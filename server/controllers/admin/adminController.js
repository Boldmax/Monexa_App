const bcrypt = require("bcryptjs");
const { query } = require("../../config/db");
const { success, error } = require("../../utils/response");
const logger = require("../../utils/logger");

// ── Dashboard stats ────────────────────────────────────────────────────────
// GET /api/admin/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const [users, txStats, walletStats, recentTx, recentUsers] = await Promise.all([
      // User counts
      query(`SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE is_verified = true) AS verified,
        COUNT(*) FILTER (WHERE is_active = true) AS active,
        COUNT(*) FILTER (WHERE created_at > now() - interval '7 days') AS new_this_week
        FROM users WHERE role = 'user'`),

      // Transaction stats
      query(`SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'completed') AS completed,
        COUNT(*) FILTER (WHERE status = 'pending' OR status = 'processing') AS pending,
        COUNT(*) FILTER (WHERE status = 'failed') AS failed,
        COALESCE(SUM(amount_naira) FILTER (WHERE status = 'completed'), 0) AS total_volume,
        COUNT(*) FILTER (WHERE created_at > now() - interval '24 hours') AS last_24h
        FROM transactions`),

      // Wallet stats
      query(`SELECT
        COALESCE(SUM(balance), 0) AS total_balance,
        COALESCE(AVG(balance), 0) AS avg_balance,
        COUNT(*) FILTER (WHERE balance > 0) AS funded_wallets
        FROM wallets`),

      // Recent 10 transactions
      query(`SELECT t.*, u.full_name, u.email FROM transactions t
        JOIN users u ON u.id = t.user_id
        ORDER BY t.created_at DESC LIMIT 10`),

      // Recent 5 users
      query(`SELECT id, full_name, email, is_verified, is_active, created_at
        FROM users WHERE role = 'user' ORDER BY created_at DESC LIMIT 5`),
    ]);

    return success(res, {
      users:       users.rows[0],
      transactions: txStats.rows[0],
      wallets:     walletStats.rows[0],
      recentTransactions: recentTx.rows,
      recentUsers: recentUsers.rows,
    });
  } catch (err) {
    logger.error("Admin dashboard error:", err.message);
    return error(res, "Failed to load dashboard", 500);
  }
};

// ── User management ────────────────────────────────────────────────────────
// GET /api/admin/users?page=&limit=&search=&status=
exports.getUsers = async (req, res) => {
  const { page = 1, limit = 20, search = "", status } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const conditions = ["role = 'user'"];
  const params     = [];
  let   idx        = 1;

  if (search) {
    conditions.push(`(full_name ILIKE $${idx} OR email ILIKE $${idx} OR phone ILIKE $${idx})`);
    params.push(`%${search}%`); idx++;
  }
  if (status === "active")   { conditions.push(`is_active = true`); }
  if (status === "inactive") { conditions.push(`is_active = false`); }
  if (status === "verified") { conditions.push(`is_verified = true`); }

  const where = conditions.join(" AND ");

  try {
    const { rows } = await query(
      `SELECT u.id, u.full_name, u.email, u.phone, u.is_verified, u.is_active,
              u.created_at, w.balance
       FROM users u LEFT JOIN wallets w ON w.user_id = u.id
       WHERE ${where}
       ORDER BY u.created_at DESC
       LIMIT $${idx++} OFFSET $${idx}`,
      [...params, parseInt(limit), offset]
    );
    const countRes = await query(`SELECT COUNT(*) FROM users u WHERE ${where}`, params);
    return success(res, { users: rows, total: parseInt(countRes.rows[0].count), page: +page, limit: +limit });
  } catch (err) {
    logger.error("Admin getUsers error:", err.message);
    return error(res, "Failed to fetch users", 500);
  }
};

// GET /api/admin/users/:id
exports.getUserDetail = async (req, res) => {
  try {
    const [userRes, txRes, walletRes] = await Promise.all([
      query(`SELECT u.*, w.balance, w.locked FROM users u
             LEFT JOIN wallets w ON w.user_id = u.id
             WHERE u.id = $1`, [req.params.id]),
      query(`SELECT * FROM transactions WHERE user_id = $1
             ORDER BY created_at DESC LIMIT 20`, [req.params.id]),
      query(`SELECT * FROM wallets WHERE user_id = $1`, [req.params.id]),
    ]);
    if (!userRes.rows[0]) return error(res, "User not found", 404);
    return success(res, { user: userRes.rows[0], transactions: txRes.rows, wallet: walletRes.rows[0] });
  } catch (err) {
    return error(res, "Failed to fetch user", 500);
  }
};

// PATCH /api/admin/users/:id/status — activate or deactivate
exports.updateUserStatus = async (req, res) => {
  const { is_active } = req.body;
  if (typeof is_active !== "boolean") return error(res, "is_active must be true or false");
  try {
    const { rows } = await query(
      "UPDATE users SET is_active=$1, updated_at=now() WHERE id=$2 AND role='user' RETURNING id, full_name, email, is_active",
      [is_active, req.params.id]
    );
    if (!rows[0]) return error(res, "User not found", 404);
    const action = is_active ? "activated" : "deactivated";
    logger.info(`Admin ${req.user.email} ${action} user ${rows[0].email}`);
    return success(res, { user: rows[0] }, `User ${action} successfully`);
  } catch (err) {
    return error(res, "Failed to update status", 500);
  }
};

// DELETE /api/admin/users/:id — hard delete
exports.deleteUser = async (req, res) => {
  const { id } = req.params;
  if (id === req.user.id) return error(res, "You cannot delete your own admin account");
  try {
    const userRes = await query("SELECT full_name, email, role FROM users WHERE id=$1", [id]);
    if (!userRes.rows[0]) return error(res, "User not found", 404);
    if (userRes.rows[0].role === "admin") return error(res, "Cannot delete another admin account");

    // Cascade deletes handle related records via FK constraints
    await query("DELETE FROM users WHERE id=$1", [id]);
    logger.info(`Admin ${req.user.email} deleted user ${userRes.rows[0].email}`);
    return success(res, {}, `User ${userRes.rows[0].full_name} deleted permanently`);
  } catch (err) {
    logger.error("Delete user error:", err.message);
    return error(res, "Failed to delete user", 500);
  }
};

// POST /api/admin/users/:id/credit — credit user wallet
exports.creditUserWallet = async (req, res) => {
  const { amount, note } = req.body;
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0)
    return error(res, "Enter a valid amount");
  try {
    const userRes = await query("SELECT full_name, email FROM users WHERE id=$1 AND role='user'", [req.params.id]);
    if (!userRes.rows[0]) return error(res, "User not found", 404);

    const { rows } = await query(
      "UPDATE wallets SET balance = balance + $1 WHERE user_id = $2 RETURNING balance",
      [parseFloat(amount), req.params.id]
    );

    // Log as a deposit transaction
    await query(
      `INSERT INTO transactions (user_id, type, status, amount_naira, fee, net_amount, reference, description)
       VALUES ($1, 'deposit', 'completed', $2, 0, $2, $3, $4)`,
      [req.params.id, parseFloat(amount), `ADMIN-${Date.now()}`, note || "Admin wallet credit"]
    );

    logger.info(`Admin ${req.user.email} credited ₦${amount} to ${userRes.rows[0].email}`);
    return success(res, { newBalance: rows[0].balance },
      `₦${Number(amount).toLocaleString()} credited to ${userRes.rows[0].full_name}'s wallet`);
  } catch (err) {
    logger.error("Credit wallet error:", err.message);
    return error(res, "Credit failed", 500);
  }
};

// ── Transaction management ─────────────────────────────────────────────────
// GET /api/admin/transactions?page=&type=&status=&search=
exports.getTransactions = async (req, res) => {
  const { page = 1, limit = 20, type, status, search } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  const conditions = [];
  const params     = [];
  let   idx        = 1;

  if (type)   { conditions.push(`t.type=$${idx++}`);   params.push(type);   }
  if (status) { conditions.push(`t.status=$${idx++}`); params.push(status); }
  if (search) {
    conditions.push(`(t.reference ILIKE $${idx} OR u.email ILIKE $${idx} OR u.full_name ILIKE $${idx})`);
    params.push(`%${search}%`); idx++;
  }

  const where = conditions.length ? "WHERE " + conditions.join(" AND ") : "";

  try {
    const { rows } = await query(
      `SELECT t.*, u.full_name, u.email FROM transactions t
       JOIN users u ON u.id = t.user_id
       ${where}
       ORDER BY t.created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
      [...params, parseInt(limit), offset]
    );
    const countRes = await query(
      `SELECT COUNT(*) FROM transactions t JOIN users u ON u.id = t.user_id ${where}`, params
    );
    return success(res, { transactions: rows, total: parseInt(countRes.rows[0].count) });
  } catch (err) {
    return error(res, "Failed to fetch transactions", 500);
  }
};

// ── Feedback / Support ─────────────────────────────────────────────────────
// GET /api/admin/feedback
exports.getFeedback = async (req, res) => {
  const { page = 1, status } = req.query;
  const offset = (parseInt(page) - 1) * 20;
  const where  = status ? `AND f.status=$2` : "";
  const params = status ? [20, offset, status] : [20, offset];
  // Use positional params correctly
  const cond   = status ? "AND f.status=$3" : "";
  try {
    const { rows } = await query(
      `SELECT f.*, u.full_name, u.email FROM feedback f
       JOIN users u ON u.id = f.user_id
       ${status ? "WHERE f.status=$3" : ""}
       ORDER BY f.created_at DESC LIMIT $1 OFFSET $2`,
      status ? [20, offset, status] : [20, offset]
    );
    const countRes = await query(
      `SELECT COUNT(*) FROM feedback f ${status ? "WHERE f.status=$1" : ""}`,
      status ? [status] : []
    );
    return success(res, { feedback: rows, total: parseInt(countRes.rows[0].count) });
  } catch (err) {
    logger.error("getFeedback error:", err.message);
    return error(res, "Failed to fetch feedback", 500);
  }
};

// PATCH /api/admin/feedback/:id — mark resolved/in-progress
exports.updateFeedback = async (req, res) => {
  const { status, adminNote } = req.body;
  if (!["open","in_progress","resolved"].includes(status))
    return error(res, "Invalid status");
  try {
    const { rows } = await query(
      `UPDATE feedback SET status=$1, admin_note=$2, updated_at=now(), resolved_by=$3
       WHERE id=$4 RETURNING *`,
      [status, adminNote || null, req.user.id, req.params.id]
    );
    if (!rows[0]) return error(res, "Feedback not found", 404);
    return success(res, { feedback: rows[0] }, "Feedback updated");
  } catch (err) {
    return error(res, "Failed to update feedback", 500);
  }
};

// ── Make a user admin ──────────────────────────────────────────────────────
// PATCH /api/admin/users/:id/make-admin
exports.makeAdmin = async (req, res) => {
  try {
    const { rows } = await query(
      "UPDATE users SET role='admin' WHERE id=$1 AND role='user' RETURNING id, full_name, email",
      [req.params.id]
    );
    if (!rows[0]) return error(res, "User not found", 404);
    logger.info(`Admin ${req.user.email} promoted ${rows[0].email} to admin`);
    return success(res, { user: rows[0] }, `${rows[0].full_name} is now an admin`);
  } catch (err) {
    return error(res, "Failed to update role", 500);
  }
};
