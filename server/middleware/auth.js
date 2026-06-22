const jwt = require("jsonwebtoken");
const { query } = require("../config/db");
const { error } = require("../utils/response");

const authenticate = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer "))
    return error(res, "Authentication required", 401);

  const token = header.split(" ")[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const result = await query(
      "SELECT id, email, full_name, role, is_active, is_verified FROM users WHERE id = $1",
      [decoded.userId]
    );

    if (!result.rows[0]) return error(res, "User not found", 401);
    if (!result.rows[0].is_active) return error(res, "Account suspended", 403);

    req.user = result.rows[0];
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") return error(res, "Session expired. Please log in again.", 401);
    return error(res, "Invalid token", 401);
  }
};

const requireVerified = (req, res, next) => {
  if (!req.user.is_verified)
    return error(res, "Please verify your email before performing this action.", 403);
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user.role !== "admin") return error(res, "Access denied", 403);
  next();
};

module.exports = { authenticate, requireVerified, requireAdmin };
