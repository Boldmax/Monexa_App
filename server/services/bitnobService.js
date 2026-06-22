const axios = require("axios");
const logger = require("../utils/logger");

const BASE = process.env.BITNOB_BASE_URL || "https://sandboxapi.bitnob.co/api/v1";

const bitnob = axios.create({
  baseURL: BASE,
  headers: {
    Authorization: `Bearer ${process.env.BITNOB_API_KEY}`,
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Log every request in dev so we can see exactly what's being sent
bitnob.interceptors.request.use((config) => {
  logger.info(`Bitnob → ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
  logger.info(`Bitnob API key present: ${!!process.env.BITNOB_API_KEY}, starts with: ${process.env.BITNOB_API_KEY?.substring(0, 8)}...`);
  return config;
});

bitnob.interceptors.response.use(
  (res) => { logger.info(`Bitnob ← ${res.status}: ${JSON.stringify(res.data)}`); return res; },
  (err) => {
    logger.error(`Bitnob ← ${err.response?.status}: ${JSON.stringify(err.response?.data)}`);
    return Promise.reject(err);
  }
);

const BITNOB_SUPPORTED = ["BTC", "USDT", "ETH", "USDC", "TRX"];

const COIN_MAP = {
  BTC:  "bitcoin",
  USDT: "usdt",
  ETH:  "ethereum",
  USDC: "usdc",
  TRX:  "tron",
};

const ensureCustomer = async (userEmail, name) => {
  try {
    const { data } = await bitnob.post("/customers", {
      email:     userEmail,
      firstName: name?.split(" ")[0] || "User",
      lastName:  name?.split(" ")[1] || "Account",
    });
    return data.data;
  } catch (err) {
    const status  = err.response?.status;
    const message = err.response?.data?.message || err.message;

    // 409 = customer already exists — that's fine, continue
    if (status === 409 || message?.toLowerCase().includes("exist")) {
      return { email: userEmail };
    }

    // 401 = bad API key
    if (status === 401) {
      throw new Error("Bitnob API key is invalid or unauthorized. Check BITNOB_API_KEY in your .env");
    }

    throw new Error(`Bitnob customer error [${status}]: ${message}`);
  }
};

const getDepositAddress = async ({ userEmail, userName, coin }) => {
  const coinUpper  = coin.toUpperCase();
  const bitnobCoin = COIN_MAP[coinUpper];

  if (!BITNOB_SUPPORTED.includes(coinUpper)) {
    throw new Error(`${coinUpper} not supported. Supported: ${BITNOB_SUPPORTED.join(", ")}`);
  }

  if (!process.env.BITNOB_API_KEY) {
    throw new Error("BITNOB_API_KEY is not set in your .env file");
  }

  await ensureCustomer(userEmail, userName);

  try {
    const { data } = await bitnob.post("/addresses/generate", {
      customerEmail:  userEmail,
      cryptocurrency: bitnobCoin,
      label:          `Monexa-${coinUpper}`,
    });

    const addressData = data.data || data;
    const address = addressData.address || addressData.walletAddress || addressData.depositAddress;

    if (!address) throw new Error("Bitnob returned no address field in response");

    return {
      address,
      coin:    coinUpper,
      network: addressData.network || addressData.blockchain || coinUpper,
    };

  } catch (err) {
    const status  = err.response?.status;
    const message = err.response?.data?.message || err.message;
    if (status === 401) throw new Error("Bitnob API key is invalid or unauthorized");
    throw new Error(message || "Failed to generate address");
  }
};

const getCustomerTransactions = async (customerEmail) => {
  try {
    const { data } = await bitnob.get(`/transactions?customerEmail=${customerEmail}`);
    return data.data || [];
  } catch { return []; }
};

const createSellOrder = async ({ userEmail, coin, amount, bankAccountNumber, bankCode, accountName }) => {
  const { data } = await bitnob.post("/offramp/initiate", {
    customerEmail:       userEmail,
    cryptocurrency:      COIN_MAP[coin.toUpperCase()] || coin.toLowerCase(),
    amount,
    destinationCurrency: "NGN",
    accountNumber:       bankAccountNumber,
    bankCode,
    accountName,
  });
  if (!data.status) throw new Error(data.message || "Sell order failed");
  return data.data;
};

const verifyWebhook = (req) => !!req.headers["x-bitnob-signature"];

module.exports = {
  getDepositAddress,
  getCustomerTransactions,
  createSellOrder,
  verifyWebhook,
  BITNOB_SUPPORTED,
};
