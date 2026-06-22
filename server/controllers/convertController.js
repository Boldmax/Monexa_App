const { query } = require("../config/db");
const { getRate } = require("../services/ratesService");
const { getDepositAddress, BITNOB_SUPPORTED } = require("../services/bitnobService");
const { success, error } = require("../utils/response");
const { generateRef } = require("../utils/helpers");
const logger = require("../utils/logger");

// Sandbox deposit addresses for testing (one per coin)
const SANDBOX_ADDRESSES = {
  BTC:  { address: "tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx", network: "testnet" },
  USDT: { address: "TDRVKqqqXHbpDBXGLrLHDCxnKqsqHFVVcL",           network: "TRC20-testnet" },
  ETH:  { address: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", network: "goerli-testnet" },
  USDC: { address: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F", network: "goerli-testnet" },
  TRX:  { address: "TDRVKqqqXHbpDBXGLrLHDCxnKqsqHFVVcL",           network: "TRC20-testnet" },
};

const bitnobConfigured = () => {
  const key = process.env.BITNOB_API_KEY || "";
  return key.length > 10;
};

// GET /api/convert/address/:coin
exports.getDepositAddress = async (req, res) => {
  const coin = req.params.coin.toUpperCase();

  if (!BITNOB_SUPPORTED.includes(coin)) {
    return error(res,
      `${coin} not supported for deposits. Supported: ${BITNOB_SUPPORTED.join(", ")}`,
      400
    );
  }

  try {
    // Always check DB cache first
    const existing = await query(
      "SELECT address, network, coin FROM deposit_addresses WHERE user_id=$1 AND coin=$2",
      [req.user.id, coin]
    );
    if (existing.rows[0]) {
      logger.info(`Returning cached address for ${req.user.email} [${coin}]`);
      return success(res, { address: existing.rows[0] });
    }

    // If Bitnob not working, use sandbox address for testing
    if (!bitnobConfigured()) {
      logger.warn(`Bitnob not configured — using sandbox address for ${coin}`);
      const sandboxAddr = SANDBOX_ADDRESSES[coin] || SANDBOX_ADDRESSES.USDT;
      await query(
        `INSERT INTO deposit_addresses (user_id, coin, address, network)
         VALUES ($1,$2,$3,$4) ON CONFLICT (user_id, coin) DO UPDATE SET address=$3`,
        [req.user.id, coin, sandboxAddr.address, sandboxAddr.network]
      );
      return success(res, {
        address: { ...sandboxAddr, coin, sandbox: true },
        message: "Sandbox mode — this is a test address, do not send real funds"
      });
    }

    // Try Bitnob
    try {
      const addrData = await getDepositAddress({
        userEmail: req.user.email,
        userName:  req.user.full_name,
        coin,
      });

      await query(
        `INSERT INTO deposit_addresses (user_id, coin, address, network)
         VALUES ($1,$2,$3,$4) ON CONFLICT (user_id, coin) DO UPDATE SET address=$3`,
        [req.user.id, coin, addrData.address, addrData.network]
      );

      return success(res, { address: addrData });

    } catch (bitnobErr) {
      logger.error("Bitnob failed, falling back to sandbox address:", bitnobErr.message);

      // Fallback to sandbox address so UI keeps working
      const sandboxAddr = SANDBOX_ADDRESSES[coin] || SANDBOX_ADDRESSES.USDT;
      await query(
        `INSERT INTO deposit_addresses (user_id, coin, address, network)
         VALUES ($1,$2,$3,$4) ON CONFLICT (user_id, coin) DO UPDATE SET address=$3`,
        [req.user.id, coin, sandboxAddr.address, sandboxAddr.network]
      );

      return success(res, {
        address: { ...sandboxAddr, coin, sandbox: true },
        message: "Using test address (Bitnob sandbox restricted). Switch to live keys for real addresses."
      });
    }

  } catch (err) {
    logger.error("Get deposit address error:", err.message);
    return error(res, err.message || "Failed to generate deposit address.", 500);
  }
};

// POST /api/convert/initiate
exports.initiateConversion = async (req, res) => {
  const { coin, amountCrypto, bankAccountId } = req.body;
  try {
    const rate = await getRate(coin);
    if (!rate) return error(res, "Unsupported coin");

    const bankRes = await query(
      "SELECT * FROM bank_accounts WHERE id=$1 AND user_id=$2",
      [bankAccountId, req.user.id]
    );
    if (!bankRes.rows[0]) return error(res, "Bank account not found");

    const gross = parseFloat(amountCrypto) * rate.naira;
    const fee   = gross * 0.005;
    const net   = gross - fee;
    const ref   = generateRef("CONV");

    const txRes = await query(
      `INSERT INTO transactions
        (user_id, type, status, coin, amount_crypto, amount_naira, rate_used, fee, net_amount, reference, metadata)
       VALUES ($1,'convert','pending',$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [
        req.user.id, coin.toUpperCase(), amountCrypto,
        gross.toFixed(2), rate.naira, fee.toFixed(2), net.toFixed(2), ref,
        JSON.stringify({
          bankAccountId,
          bankName:      bankRes.rows[0].bank_name,
          accountNumber: bankRes.rows[0].account_number,
        }),
      ]
    );

    return success(res, { transaction: txRes.rows[0] },
      "Conversion initiated. Send crypto to your deposit address.");

  } catch (err) {
    logger.error("Initiate conversion error:", err.message);
    return error(res, "Failed to initiate conversion", 500);
  }
};

// GET /api/convert/history
exports.getHistory = async (req, res) => {
  try {
    const { rows } = await query(
      "SELECT * FROM transactions WHERE user_id=$1 AND type='convert' ORDER BY created_at DESC LIMIT 20",
      [req.user.id]
    );
    return success(res, { transactions: rows });
  } catch (err) {
    return error(res, "Failed to fetch history", 500);
  }
};
