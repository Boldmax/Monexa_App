require("dotenv").config();
const express = require("express");
const cors = require("cors");
const compression = require("compression");
const morgan = require("morgan");
const cron = require("node-cron");

const logger = require("./utils/logger");
const { helmetConfig, globalLimiter, hpp } = require("./middleware/security");
const routes = require("./routes");
const { getLiveRates } = require("./services/ratesService");

const app = express();
const PORT = process.env.PORT || 5000;

app.set("trust proxy", 1);
app.use(helmetConfig);
app.use(globalLimiter);
app.use(hpp());
app.use(compression());

app.use(cors({
  origin: [
    process.env.CLIENT_URL || "http://localhost:3000",
    /\.monexa\.com$/,
  ],
  credentials: true,
  methods: ["GET","POST","PUT","DELETE","OPTIONS"],
  allowedHeaders: ["Content-Type","Authorization"],
}));

app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));
app.use(morgan("dev"));

app.use("/api", routes);

// Health check — works even if DB/Redis are down
app.get("/health", async (req, res) => {
  let dbOk = false, redisOk = false;

  if (process.env.DATABASE_URL) {
    try {
      const { pool } = require("./config/db");
      await pool.query("SELECT 1");
      dbOk = true;
    } catch {}
  }

  if (process.env.REDIS_URL) {
    try {
      const { getRedis } = require("./config/redis");
      const r = await getRedis();
      await r.ping();
      redisOk = true;
    } catch {}
  }

  res.json({
    status: "running",
    app: "Monexa API v2",
    db:    process.env.DATABASE_URL ? (dbOk ? "connected" : "error — check DATABASE_URL") : "not configured",
    redis: process.env.REDIS_URL    ? (redisOk ? "connected" : "error — check REDIS_URL") : "not configured",
    uptime: process.uptime().toFixed(0) + "s",
    env: process.env.NODE_ENV || "development",
    configured: {
      database:     !!process.env.DATABASE_URL,
      flutterwave:  !!process.env.FLW_SECRET_KEY,
      vtpass:       !!process.env.VTPASS_USERNAME,
      bitnob:       !!process.env.BITNOB_API_KEY,
      email:        !!process.env.SMTP_USER,
    }
  });
});

// 404
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.path} not found` });
});

// Global error handler
app.use((err, req, res, next) => {
  logger.error("Unhandled error:", err);
  res.status(500).json({
    success: false,
    message: process.env.NODE_ENV === "production" ? "Internal server error" : err.message,
  });
});

// Refresh rates every 30s only if CoinGecko is reachable
cron.schedule("*/30 * * * * *", async () => {
  try { await getLiveRates(); } catch {}
});

// ── Start — never crash on missing DB, just warn ──────────────────
app.listen(PORT, () => {
  logger.info(`Monexa API running on http://localhost:${PORT}`);

  if (!process.env.DATABASE_URL) {
    logger.warn("DATABASE_URL not set — database features disabled. Add it to your .env file.");
  } else {
    // Try DB connection after boot (non-blocking)
    const { pool } = require("./config/db");
    pool.query("SELECT 1")
      .then(() => logger.info("Database connected"))
      .catch(e => logger.error("Database connection failed:", e.message));
  }

  if (!process.env.REDIS_URL) {
    logger.warn("REDIS_URL not set — rate caching disabled (app still works).");
  }

  // Warm up rate cache (non-blocking)
  getLiveRates().catch(() => {});
});

process.on("SIGTERM", async () => {
  if (process.env.DATABASE_URL) {
    try { const { pool } = require("./config/db"); await pool.end(); } catch {}
  }
  process.exit(0);
});
