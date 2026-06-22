const axios   = require("axios");
const { query } = require("../config/db");
const { success, error } = require("../utils/response");
const { generateRef }    = require("../utils/helpers");
const logger  = require("../utils/logger");

const FLW_BASE   = "https://api.flutterwave.com/v3";
const flwHeaders = () => ({ Authorization: `Bearer ${process.env.FLW_SECRET_KEY}` });

// POST /api/wallet/initiate-funding
// Creates a Flutterwave payment link for the user to fund their wallet
exports.initiateFunding = async (req, res) => {
  const { amount } = req.body;
  if (!amount || isNaN(amount) || parseFloat(amount) < 100)
    return error(res, "Minimum funding amount is ₦100");
  if (parseFloat(amount) > 5000000)
    return error(res, "Maximum single funding is ₦5,000,000");

  const reference = generateRef("FUND");

  try {
    // Save pending transaction first
    await query(
      `INSERT INTO transactions
         (user_id, type, status, amount_naira, fee, net_amount, reference, description)
       VALUES ($1,'deposit','pending',$2,0,$2,$3,$4)`,
      [req.user.id, parseFloat(amount), reference, "Wallet Funding via Flutterwave"]
    );

    // If FLW not configured, return sandbox simulation
    if (!process.env.FLW_SECRET_KEY || process.env.FLW_SECRET_KEY.length < 10) {
      logger.warn("FLW not configured — returning sandbox funding link");
      return success(res, {
        reference,
        paymentLink: `${process.env.CLIENT_URL || "http://localhost:3000"}/#/sandbox-payment?ref=${reference}&amount=${amount}`,
        sandbox: true,
      });
    }

    // Create Flutterwave payment link
    const payload = {
      tx_ref:       reference,
      amount:       parseFloat(amount),
      currency:     "NGN",
      payment_options: "card,banktransfer,ussd,account",
      redirect_url: `${process.env.CLIENT_URL || "http://localhost:3000"}/#/fund-wallet`,
      customer: {
        email:      req.user.email,
        name:       req.user.full_name,
      },
      customizations: {
        title:       "Monexa Wallet Funding",
        description: `Fund your Monexa wallet with ₦${Number(amount).toLocaleString()}`,
        logo:        `${process.env.CLIENT_URL || "http://localhost:3000"}/logo.png`,
      },
      meta: {
        user_id:   req.user.id,
        reference,
      },
    };

    const { data } = await axios.post(`${FLW_BASE}/payments`, payload, { headers: flwHeaders() });
    if (data.status !== "success") throw new Error(data.message || "Failed to create payment link");

    logger.info(`Funding initiated: ${reference} ₦${amount} for ${req.user.email}`);
    return success(res, { reference, paymentLink: data.data.link });

  } catch (err) {
    // Clean up pending transaction on failure
    await query("DELETE FROM transactions WHERE reference=$1", [reference]).catch(() => {});
    logger.error("initiateFunding error:", err.response?.data || err.message);
    return error(res, err.response?.data?.message || "Payment initiation failed", 500);
  }
};

// GET /api/wallet/verify-funding/:reference
// Checks if Flutterwave payment was completed, credits wallet if so
exports.verifyFunding = async (req, res) => {
  const { reference } = req.params;

  try {
    // Get our transaction record
    const txRes = await query(
      "SELECT * FROM transactions WHERE reference=$1 AND user_id=$2 AND type='deposit'",
      [reference, req.user.id]
    );
    if (!txRes.rows[0]) return error(res, "Transaction not found", 404);
    const tx = txRes.rows[0];

    // Already completed
    if (tx.status === "completed") {
      const walletRes = await query("SELECT balance FROM wallets WHERE user_id=$1", [req.user.id]);
      return success(res, { status:"completed", newBalance: walletRes.rows[0].balance });
    }

    // Sandbox mode — auto complete
    if (!process.env.FLW_SECRET_KEY || process.env.FLW_SECRET_KEY.length < 10) {
      await query("UPDATE transactions SET status='completed', updated_at=now() WHERE reference=$1", [reference]);
      const { rows } = await query(
        "UPDATE wallets SET balance=balance+$1 WHERE user_id=$2 RETURNING balance",
        [tx.amount_naira, req.user.id]
      );
      return success(res, { status:"completed", newBalance: rows[0].balance, sandbox: true });
    }

    // Verify with Flutterwave
    const { data } = await axios.get(
      `${FLW_BASE}/transactions/verify_by_reference?tx_ref=${reference}`,
      { headers: flwHeaders() }
    );

    const flwTx = data.data;

    if (
      data.status === "success" &&
      flwTx.status === "successful" &&
      parseFloat(flwTx.amount) >= parseFloat(tx.amount_naira) &&
      flwTx.currency === "NGN"
    ) {
      // Credit wallet
      const { rows } = await query(
        "UPDATE wallets SET balance=balance+$1 WHERE user_id=$2 RETURNING balance",
        [parseFloat(tx.amount_naira), req.user.id]
      );
      await query(
        "UPDATE transactions SET status='completed', external_ref=$1, updated_at=now() WHERE reference=$2",
        [String(flwTx.id), reference]
      );
      logger.info(`Wallet funded: ${reference} ₦${tx.amount_naira} for user ${req.user.id}`);
      return success(res, { status:"completed", newBalance: rows[0].balance });
    }

    if (flwTx.status === "failed") {
      await query("UPDATE transactions SET status='failed' WHERE reference=$1", [reference]);
      return success(res, { status:"failed" });
    }

    return success(res, { status:"pending" });

  } catch (err) {
    logger.error("verifyFunding error:", err.response?.data || err.message);
    return success(res, { status:"pending" }); // don't error — just tell client to keep polling
  }
};
