const bcrypt = require("bcryptjs");
const { query } = require("../config/db");
const { success, error } = require("../utils/response");

// GET /api/user/profile
exports.getProfile = async (req, res) => {
  const { rows } = await query(
    "SELECT u.id, u.full_name, u.email, u.phone, u.is_verified, u.bvn_verified, u.created_at, w.balance FROM users u LEFT JOIN wallets w ON w.user_id=u.id WHERE u.id=$1",
    [req.user.id]
  );
  return success(res, { user: rows[0] });
};

// GET /api/user/wallet
exports.getWallet = async (req, res) => {
  const { rows } = await query("SELECT * FROM wallets WHERE user_id=$1", [req.user.id]);
  return success(res, { wallet: rows[0] });
};

// POST /api/user/set-pin
exports.setPin = async (req, res) => {
  const { pin, password } = req.body;
  if (!/^\d{4,6}$/.test(pin)) return error(res, "PIN must be 4-6 digits");
  try {
    const userRes = await query("SELECT password_hash FROM users WHERE id=$1", [req.user.id]);
    if (!(await bcrypt.compare(password, userRes.rows[0].password_hash)))
      return error(res, "Incorrect password", 401);
    const pinHash = await bcrypt.hash(pin, 12);
    await query("UPDATE users SET pin_hash=$1 WHERE id=$2", [pinHash, req.user.id]);
    return success(res, {}, "Transaction PIN set successfully");
  } catch (err) {
    return error(res, "Failed to set PIN", 500);
  }
};

// GET /api/user/transactions  — supports ?type=&status=&page=&limit=
exports.getTransactions = async (req, res) => {
  const { page = 1, limit = 15, type, status } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  // Build dynamic WHERE clause
  const conditions = ["user_id=$1"];
  const params     = [req.user.id];
  let   idx        = 2;

  if (type)   { conditions.push(`type=$${idx++}`);   params.push(type);   }
  if (status) { conditions.push(`status=$${idx++}`); params.push(status); }

  const where = conditions.join(" AND ");

  try {
    const { rows } = await query(
      `SELECT * FROM transactions WHERE ${where} ORDER BY created_at DESC LIMIT $${idx++} OFFSET $${idx}`,
      [...params, parseInt(limit), offset]
    );
    const countRes = await query(
      `SELECT COUNT(*) FROM transactions WHERE ${where}`,
      params
    );
    return success(res, {
      transactions: rows,
      total:  parseInt(countRes.rows[0].count),
      page:   parseInt(page),
      limit:  parseInt(limit),
    });
  } catch (err) {
    return error(res, "Failed to fetch transactions", 500);
  }
};

// POST /api/user/change-password
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) return error(res, "Both passwords are required");
  if (newPassword.length < 8) return error(res, "New password must be at least 8 characters");
  try {
    const userRes = await query("SELECT password_hash FROM users WHERE id=$1", [req.user.id]);
    const match = await bcrypt.compare(currentPassword, userRes.rows[0].password_hash);
    if (!match) return error(res, "Current password is incorrect", 401);
    const hash = await bcrypt.hash(newPassword, 12);
    await query("UPDATE users SET password_hash=$1, updated_at=now() WHERE id=$2", [hash, req.user.id]);
    return success(res, {}, "Password changed successfully");
  } catch (err) {
    return error(res, "Failed to change password", 500);
  }
};

// POST /api/user/credit-wallet  (dev/testing only)
exports.creditWallet = async (req, res) => {
  const { amount } = req.body;
  if (!amount || isNaN(amount) || parseFloat(amount) <= 0)
    return error(res, "Enter a valid amount");
  if (process.env.NODE_ENV === "production")
    return error(res, "Not available in production", 403);
  try {
    const { rows } = await query(
      "UPDATE wallets SET balance = balance + $1 WHERE user_id = $2 RETURNING balance",
      [parseFloat(amount), req.user.id]
    );
    return success(res, { newBalance: rows[0].balance, credited: parseFloat(amount) },
      `₦${Number(amount).toLocaleString()} credited to your wallet`);
  } catch (err) {
    return error(res, "Credit failed", 500);
  }
};
