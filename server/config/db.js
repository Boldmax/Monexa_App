const { Pool } = require("pg");
const logger = require("../utils/logger");

let pool;

if (process.env.DATABASE_URL) {
  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: 10,
    min: 2,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10000,
  });

  pool.on("error", (err) => {
    logger.error("Unexpected DB pool error:", err.message);
  });

  pool.on("connect", () => {
    logger.info("New DB client connected");
  });

} else {
  const stub = () => Promise.reject(
    new Error("DATABASE_URL is not set. Add it to your .env file.")
  );
  pool = { query: stub, connect: stub, end: () => Promise.resolve() };
}

const query = async (text, params) => {
  try {
    return await pool.query(text, params);
  } catch (err) {
    logger.error(`DB query error: ${err.message}`);
    throw err;
  }
};

module.exports = { query, pool };
