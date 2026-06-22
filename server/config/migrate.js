require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const { pool } = require("./db");

const migrate = async () => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    await client.query(`
      CREATE EXTENSION IF NOT EXISTS "pgcrypto";

      -- ── Users ──────────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS users (
        id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email         TEXT UNIQUE NOT NULL,
        phone         TEXT UNIQUE,
        full_name     TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        pin_hash      TEXT,
        role          TEXT DEFAULT 'user' CHECK (role IN ('user','admin')),
        is_verified   BOOLEAN DEFAULT false,
        phone_verified BOOLEAN DEFAULT false,
        bvn_verified  BOOLEAN DEFAULT false,
        is_active     BOOLEAN DEFAULT true,
        created_at    TIMESTAMPTZ DEFAULT now(),
        updated_at    TIMESTAMPTZ DEFAULT now()
      );

      -- ── OTP codes (email + phone verification) ────────────────────
      CREATE TABLE IF NOT EXISTS otp_codes (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
        code       TEXT NOT NULL,
        type       TEXT NOT NULL CHECK (type IN ('email_verify','phone_verify','login','pin_reset')),
        expires_at TIMESTAMPTZ NOT NULL,
        used       BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      -- ── Refresh tokens ────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL,
        expires_at TIMESTAMPTZ NOT NULL,
        revoked    BOOLEAN DEFAULT false,
        created_at TIMESTAMPTZ DEFAULT now()
      );

      -- ── Wallets (one per user, stores naira balance) ──────────────
      CREATE TABLE IF NOT EXISTS wallets (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        balance    NUMERIC(18,2) DEFAULT 0 CHECK (balance >= 0),
        locked     NUMERIC(18,2) DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT now(),
        updated_at TIMESTAMPTZ DEFAULT now()
      );

      -- ── Bank accounts (saved by user) ─────────────────────────────
      CREATE TABLE IF NOT EXISTS bank_accounts (
        id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id        UUID REFERENCES users(id) ON DELETE CASCADE,
        bank_name      TEXT NOT NULL,
        bank_code      TEXT NOT NULL,
        account_number TEXT NOT NULL,
        account_name   TEXT NOT NULL,
        is_default     BOOLEAN DEFAULT false,
        created_at     TIMESTAMPTZ DEFAULT now()
      );

      -- ── Transactions ──────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS transactions (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id         UUID REFERENCES users(id),
        type            TEXT NOT NULL CHECK (type IN ('convert','transfer','bill','deposit','withdrawal')),
        status          TEXT DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed','reversed')),
        coin            TEXT,
        amount_crypto   NUMERIC(24,8),
        amount_naira    NUMERIC(18,2),
        rate_used       NUMERIC(18,2),
        fee             NUMERIC(18,2) DEFAULT 0,
        net_amount      NUMERIC(18,2),
        reference       TEXT UNIQUE NOT NULL,
        external_ref    TEXT,
        metadata        JSONB DEFAULT '{}',
        description     TEXT,
        created_at      TIMESTAMPTZ DEFAULT now(),
        updated_at      TIMESTAMPTZ DEFAULT now()
      );

      -- ── Crypto deposit addresses (per user per coin) ──────────────
      CREATE TABLE IF NOT EXISTS deposit_addresses (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID REFERENCES users(id) ON DELETE CASCADE,
        coin       TEXT NOT NULL,
        address    TEXT NOT NULL,
        network    TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT now(),
        UNIQUE(user_id, coin)
      );

      -- ── Audit log ─────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS audit_log (
        id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id    UUID REFERENCES users(id),
        action     TEXT NOT NULL,
        ip_address TEXT,
        user_agent TEXT,
        metadata   JSONB DEFAULT '{}',
        created_at TIMESTAMPTZ DEFAULT now()
      );

      -- ── Indexes ───────────────────────────────────────────────────
      CREATE INDEX IF NOT EXISTS idx_transactions_user_id   ON transactions(user_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_status    ON transactions(status);
      CREATE INDEX IF NOT EXISTS idx_transactions_created   ON transactions(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_otp_user_type          ON otp_codes(user_id, type);
      CREATE INDEX IF NOT EXISTS idx_audit_user_id          ON audit_log(user_id);
    `);

    await client.query("COMMIT");
    console.log("✅ Database migration complete");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("❌ Migration failed:", err.message);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
};

migrate();

// Run this separately to add feedback table if already migrated
const addFeedbackTable = async () => {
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
    console.log("✅ Feedback table ready");
  } catch (err) {
    console.error("Feedback table error:", err.message);
  } finally {
    client.release();
  }
};

// Export for standalone use
module.exports = { addFeedbackTable };
