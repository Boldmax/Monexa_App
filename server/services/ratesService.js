const axios = require("axios");
const { cacheGet, cacheSet } = require("../config/redis");
const logger = require("../utils/logger");

const COIN_IDS = {
  BTC:  "bitcoin",
  ETH:  "ethereum",
  USDT: "tether",
  SOL:  "solana",
  BNB:  "binancecoin",
  USDC: "usd-coin",
  TRX:  "tron",
};

const CACHE_KEY = "live_rates";
const CACHE_TTL = 30; // seconds

// Fallback rates if API is down (updated periodically)
const FALLBACK_RATES = {
  BTC:  { naira: 148500000, usd: 97000 },
  ETH:  { naira: 5120000,   usd: 3350 },
  USDT: { naira: 1530,      usd: 1 },
  SOL:  { naira: 220000,    usd: 144 },
  BNB:  { naira: 860000,    usd: 562 },
  USDC: { naira: 1528,      usd: 1 },
  TRX:  { naira: 390,       usd: 0.255 },
};

const fetchFromCoinGecko = async () => {
  const ids = Object.values(COIN_IDS).join(",");
  const { data } = await axios.get(`${process.env.COINGECKO_API_URL}/simple/price`, {
    params: {
      ids,
      vs_currencies: "ngn,usd",
      include_24hr_change: true,
      include_last_updated_at: true,
    },
    timeout: 8000,
    headers: process.env.COINGECKO_API_KEY
      ? { "x-cg-pro-api-key": process.env.COINGECKO_API_KEY }
      : {},
  });

  const rates = {};
  Object.entries(COIN_IDS).forEach(([symbol, id]) => {
    if (data[id]) {
      rates[symbol] = {
        naira:     data[id].ngn,
        usd:       data[id].usd,
        change24h: data[id].usd_24h_change?.toFixed(2) || "0.00",
        updatedAt: data[id].last_updated_at
          ? new Date(data[id].last_updated_at * 1000).toISOString()
          : new Date().toISOString(),
      };
    }
  });
  return rates;
};

const getLiveRates = async () => {
  // 1. Check Redis cache first
  const cached = await cacheGet(CACHE_KEY);
  if (cached) return JSON.parse(cached);

  // 2. Fetch from CoinGecko
  try {
    const rates = await fetchFromCoinGecko();
    await cacheSet(CACHE_KEY, JSON.stringify(rates), CACHE_TTL);
    logger.info("Rates refreshed from CoinGecko");
    return rates;
  } catch (err) {
    logger.error("CoinGecko fetch failed, using fallback:", err.message);
    return FALLBACK_RATES;
  }
};

const getRate = async (coin) => {
  const rates = await getLiveRates();
  return rates[coin.toUpperCase()] || null;
};

module.exports = { getLiveRates, getRate };
