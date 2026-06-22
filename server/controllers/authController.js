const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { v4: uuidv4 } = require("uuid");
const { query } = require("../config/db");
const { success, error } = require("../utils/response");
const { generateOTP } = require("../utils/helpers");
const { sendEmail, emailTemplates } = require("../services/emailService");
const logger = require("../utils/logger");

const signTokens = (userId) => {
  const access = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "15m",
  });
  const refresh = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  });
  return { access, refresh };
};

// POST /api/auth/register
exports.register = async (req, res) => {
  const { fullName, email, phone, password } = req.body;
  try {
    // Check duplicate
    const exists = await query("SELECT id FROM users WHERE email=$1 OR phone=$2", [email, phone]);
    if (exists.rows.length) return error(res, "Email or phone already registered");

    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      `INSERT INTO users (full_name, email, phone, password_hash) VALUES ($1,$2,$3,$4) RETURNING id, full_name, email`,
      [fullName, email, phone, hash]
    );
    const user = result.rows[0];

    // Create wallet
    await query("INSERT INTO wallets (user_id) VALUES ($1)", [user.id]);

    // Send verification email
    const otp = generateOTP(6);
    const expires = new Date(Date.now() + 10 * 60 * 1000);
    await query(
      "INSERT INTO otp_codes (user_id, code, type, expires_at) VALUES ($1,$2,$3,$4)",
      [user.id, otp, "email_verify", expires]
    );
    const tmpl = emailTemplates.verifyEmail(user.full_name, otp);
    await sendEmail({ to: email, ...tmpl });

    const tokens = signTokens(user.id);
    // Store refresh token hash
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)",
      [user.id, await bcrypt.hash(tokens.refresh, 8), new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
    );

    logger.info(`New user registered: ${email}`);
    return success(res, { user: { id: user.id, fullName: user.full_name, email: user.email }, tokens }, "Registration successful. Check your email to verify.", 201);
  } catch (err) {
    logger.error("Register error:", err);
    return error(res, "Registration failed. Please try again.", 500);
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const result = await query(
      "SELECT id, full_name, email, password_hash, is_active, is_verified, role FROM users WHERE email=$1",
      [email]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash)))
      return error(res, "Invalid email or password", 401);

    if (!user.is_active) return error(res, "Account suspended. Contact support.", 403);

    const tokens = signTokens(user.id);
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)",
      [user.id, await bcrypt.hash(tokens.refresh, 8), new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
    );

    // Audit log
    await query("INSERT INTO audit_log (user_id, action, ip_address) VALUES ($1,$2,$3)",
      [user.id, "login", req.ip]);

    return success(res, {
      user: { id: user.id, fullName: user.full_name, email: user.email, role: user.role, isVerified: user.is_verified },
      tokens,
    }, "Login successful");
  } catch (err) {
    logger.error("Login error:", err);
    return error(res, "Login failed", 500);
  }
};

// POST /api/auth/verify-email
exports.verifyEmail = async (req, res) => {
  const { otp } = req.body;
  const userId = req.user.id;
  try {
    const result = await query(
      "SELECT * FROM otp_codes WHERE user_id=$1 AND type='email_verify' AND used=false AND expires_at > now() ORDER BY created_at DESC LIMIT 1",
      [userId]
    );
    const record = result.rows[0];
    if (!record || record.code !== otp) return error(res, "Invalid or expired code");

    await query("UPDATE otp_codes SET used=true WHERE id=$1", [record.id]);
    await query("UPDATE users SET is_verified=true WHERE id=$1", [userId]);
    return success(res, {}, "Email verified successfully");
  } catch (err) {
    logger.error("Verify email error:", err);
    return error(res, "Verification failed", 500);
  }
};

// POST /api/auth/refresh
exports.refresh = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return error(res, "Refresh token required", 401);
  try {
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const tokens = await query(
      "SELECT * FROM refresh_tokens WHERE user_id=$1 AND revoked=false AND expires_at > now()",
      [decoded.userId]
    );
    // Verify one matches
    let valid = false;
    for (const t of tokens.rows) {
      if (await bcrypt.compare(refreshToken, t.token_hash)) { valid = true; break; }
    }
    if (!valid) return error(res, "Invalid refresh token", 401);

    const newTokens = signTokens(decoded.userId);
    await query(
      "INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)",
      [decoded.userId, await bcrypt.hash(newTokens.refresh, 8), new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)]
    );
    return success(res, { tokens: newTokens });
  } catch {
    return error(res, "Session expired. Please log in again.", 401);
  }
};

// POST /api/auth/logout
exports.logout = async (req, res) => {
  await query("UPDATE refresh_tokens SET revoked=true WHERE user_id=$1", [req.user.id]);
  return success(res, {}, "Logged out");
};

// POST /api/auth/forgot-password
exports.forgotPassword = async (req, res) => {
  const { email } = req.body;
  try {
    const result = await query("SELECT id, full_name FROM users WHERE email=$1", [email]);
    if (!result.rows[0]) return success(res, {}, "If this email exists, a reset code was sent"); // don't reveal

    const user = result.rows[0];
    const otp = generateOTP(6);
    await query(
      "INSERT INTO otp_codes (user_id, code, type, expires_at) VALUES ($1,$2,$3,$4)",
      [user.id, otp, "pin_reset", new Date(Date.now() + 10 * 60 * 1000)]
    );
    const tmpl = emailTemplates.passwordReset(user.full_name, otp);
    await sendEmail({ to: email, ...tmpl });
    return success(res, {}, "Password reset code sent to your email");
  } catch (err) {
    logger.error("Forgot password error:", err);
    return error(res, "Request failed", 500);
  }
};

// POST /api/auth/reset-password
exports.resetPassword = async (req, res) => {
  const { email, otp, newPassword } = req.body;
  try {
    const userRes = await query("SELECT id FROM users WHERE email=$1", [email]);
    if (!userRes.rows[0]) return error(res, "Invalid request");

    const userId = userRes.rows[0].id;
    const otpRes = await query(
      "SELECT * FROM otp_codes WHERE user_id=$1 AND type='pin_reset' AND used=false AND expires_at > now() ORDER BY created_at DESC LIMIT 1",
      [userId]
    );
    if (!otpRes.rows[0] || otpRes.rows[0].code !== otp) return error(res, "Invalid or expired code");

    const hash = await bcrypt.hash(newPassword, 12);
    await query("UPDATE users SET password_hash=$1 WHERE id=$2", [hash, userId]);
    await query("UPDATE otp_codes SET used=true WHERE id=$1", [otpRes.rows[0].id]);
    await query("UPDATE refresh_tokens SET revoked=true WHERE user_id=$1", [userId]);
    return success(res, {}, "Password reset successful. Please log in.");
  } catch (err) {
    logger.error("Reset password error:", err);
    return error(res, "Reset failed", 500);
  }
};
