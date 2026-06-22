require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { pool } = require("../config/db");

const run = async () => {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS feedback (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
        subject     TEXT NOT NULL,
        message     TEXT NOT NULL,
        category    TEXT DEFAULT 'general' CHECK (category IN ('general','payment','technical','account','other')),
        status      TEXT DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved')),
        admin_note  TEXT,
        resolved_by UUID REFERENCES users(id),
        created_at  TIMESTAMPTZ DEFAULT now(),
        updated_at  TIMESTAMPTZ DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS idx_feedback_user_id ON feedback(user_id);
      CREATE INDEX IF NOT EXISTS idx_feedback_status  ON feedback(status);
    `);
    console.log("✅ Feedback table created successfully");
  } catch (err) {
    console.error("❌ Error:", err.message);
  } finally {
    client.release();
    pool.end();
  }
};

run();
