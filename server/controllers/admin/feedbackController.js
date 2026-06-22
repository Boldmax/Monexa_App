const { query } = require("../../config/db");
const { success, error } = require("../../utils/response");
const logger = require("../../utils/logger");

// POST /api/feedback  — user submits feedback
exports.submitFeedback = async (req, res) => {
  const { subject, message, category } = req.body;
  if (!subject || !message) return error(res, "Subject and message are required");
  try {
    const { rows } = await query(
      `INSERT INTO feedback (user_id, subject, message, category, status)
       VALUES ($1,$2,$3,$4,'open') RETURNING *`,
      [req.user.id, subject, message, category || "general"]
    );
    return success(res, { feedback: rows[0] }, "Feedback submitted. Our team will respond shortly.", 201);
  } catch (err) {
    logger.error("submitFeedback error:", err.message);
    return error(res, "Failed to submit feedback", 500);
  }
};

// GET /api/feedback/mine — user sees their own tickets
exports.getMyFeedback = async (req, res) => {
  try {
    const { rows } = await query(
      "SELECT * FROM feedback WHERE user_id=$1 ORDER BY created_at DESC",
      [req.user.id]
    );
    return success(res, { feedback: rows });
  } catch (err) {
    return error(res, "Failed to fetch feedback", 500);
  }
};
