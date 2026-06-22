const axios = require("axios");
const logger = require("../utils/logger");

const BASE = "https://api.flutterwave.com/v3";

const flwClient = axios.create({
  baseURL: BASE,
  timeout: 30000,
});

// Log every request and response in dev
flwClient.interceptors.request.use((config) => {
  config.headers["Authorization"] = `Bearer ${process.env.FLW_SECRET_KEY}`;
  logger.info(`FLW → ${config.method?.toUpperCase()} ${config.url}`);
  return config;
});

flwClient.interceptors.response.use(
  (res) => {
    logger.info(`FLW ← ${res.status}: ${JSON.stringify(res.data)}`);
    return res;
  },
  (err) => {
    logger.error(`FLW ← ${err.response?.status}: ${JSON.stringify(err.response?.data)}`);
    logger.error(`FLW error message: ${err.message}`);
    return Promise.reject(err);
  }
);

// Verify a bank account number
const verifyBankAccount = async (accountNumber, bankCode) => {
  const { data } = await flwClient.post("/accounts/resolve", {
    account_number: accountNumber,
    account_bank:   bankCode,
  });
  if (data.status !== "success") throw new Error("Account verification failed");
  return {
    accountName:   data.data.account_name,
    accountNumber: data.data.account_number,
  };
};

// Get list of Nigerian banks
const getBanks = async () => {
  const cached = global._banksCache;
  if (cached && Date.now() - cached.ts < 86400000) return cached.banks;

  const { data } = await flwClient.get("/banks/NG");
  const banks = data.data.map((b) => ({ name: b.name, code: b.code }));
  global._banksCache = { banks, ts: Date.now() };
  return banks;
};

// Initiate a bank transfer
const initiateTransfer = async ({ accountNumber, bankCode, accountName, amount, reference, narration }) => {
  const payload = {
    account_bank:    bankCode,
    account_number:  accountNumber,
    amount,
    narration:       narration || "Monexa Payout",
    currency:        "NGN",
    reference,
    debit_currency:  "NGN",
  };

  const { data } = await flwClient.post("/transfers", payload);

  if (data.status !== "success") {
    throw new Error(data.message || "Transfer initiation failed");
  }

  logger.info(`FLW transfer initiated: ${reference} → ${accountNumber}`);
  return {
    flwRef:    data.data.id,
    status:    data.data.status,
    reference,
  };
};

// Check transfer status
const getTransferStatus = async (flwRef) => {
  const { data } = await flwClient.get(`/transfers/${flwRef}`);
  return data.data;
};

// Verify webhook signature
const verifyWebhookSignature = (signature) =>
  signature === process.env.FLW_WEBHOOK_SECRET;

module.exports = {
  verifyBankAccount,
  getBanks,
  initiateTransfer,
  getTransferStatus,
  verifyWebhookSignature,
};
