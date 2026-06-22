const logger = require("../utils/logger");

let client;
let isConnected = false;

const getRedis = async () => {
  if (!process.env.REDIS_URL) throw new Error("REDIS_URL not configured");
  if (client && isConnected) return client;

  const { createClient } = require("redis");
  client = createClient({
    url: process.env.REDIS_URL,
    socket: { reconnectStrategy: (r) => Math.min(r * 100, 3000) },
  });
  client.on("error",   (e) => { logger.error("Redis error:", e.message); isConnected = false; });
  client.on("connect", ()  => { isConnected = true; });
  await client.connect();
  return client;
};

const cacheGet = async (key) => {
  try { const r = await getRedis(); return await r.get(key); } catch { return null; }
};

const cacheSet = async (key, value, ttl = 60) => {
  try {
    const r = await getRedis();
    await r.setEx(key, ttl, typeof value === "string" ? value : JSON.stringify(value));
  } catch { /* silent — Redis is optional */ }
};

const cacheDel = async (key) => {
  try { const r = await getRedis(); await r.del(key); } catch {}
};

module.exports = { getRedis, cacheGet, cacheSet, cacheDel };
