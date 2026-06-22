const { query } = require("../config/db");
const { verifyWebhookSignature } = require("../services/flutterwaveService");
const { sendEmail, emailTemplates } = require("../services/emailService");
const logger = require("../utils/logger");

// POST /api/webhooks/flutterwave
exports.flutterwaveWebhook = async (req, res) => {
  const signature = req.headers["verif-hash"];
  if (!verifyWebhookSignature(signature)) {
    logger.warn("Invalid Flutterwave webhook signature");
    return res.status(401).json({ message: "Unauthorized" });
  }

  res.status(200).json({ received: true }); // respond fast

  const { event, data } = req.body;

  try {
    if (event === "transfer.completed") {
      await query(
        "UPDATE transactions SET status='completed', updated_at=now() WHERE external_ref=$1",
        [String(data.id)]
      );
      // Release locked funds
      const txRes = await query("SELECT user_id, amount_naira FROM transactions WHERE external_ref=$1", [String(data.id)]);
      if (txRes.rows[0]) {
        await query("UPDATE wallets SET locked=locked-$1 WHERE user_id=$2", [txRes.rows[0].amount_naira, txRes.rows[0].user_id]);
        // Email the user
        const userRes = await query("SELECT full_name, email FROM users WHERE id=$1", [txRes.rows[0].user_id]);
        if (userRes.rows[0]) {
          const tmpl = emailTemplates.transactionAlert(userRes.rows[0].full_name, "transfer", txRes.rows[0].amount_naira, data.reference);
          await sendEmail({ to: userRes.rows[0].email, ...tmpl });
        }
      }
      logger.info(`Transfer completed: ${data.reference}`);

    } else if (event === "transfer.failed") {
      const txRes = await query(
        "SELECT user_id, amount_naira FROM transactions WHERE external_ref=$1",
        [String(data.id)]
      );
      if (txRes.rows[0]) {
        // Refund wallet
        await query(
          "UPDATE wallets SET balance=balance+$1, locked=locked-$1 WHERE user_id=$2",
          [txRes.rows[0].amount_naira, txRes.rows[0].user_id]
        );
        await query("UPDATE transactions SET status='failed', updated_at=now() WHERE external_ref=$1", [String(data.id)]);
        logger.warn(`Transfer failed and refunded: ${data.reference}`);
      }
    }
  } catch (err) {
    logger.error("Webhook processing error:", err.message);
  }
};

// POST /api/webhooks/bitnob  — crypto deposit confirmed
exports.bitnobWebhook = async (req, res) => {
  res.status(200).json({ received: true });

  const { event, data } = req.body;
  try {
    if (event === "transaction.confirmed" || event === "address.transaction.confirmed") {
      const address = data.address;
      const amountCrypto = data.amount;
      const coin = data.cryptocurrency;

      // Find which user owns this address
      const addrRes = await query("SELECT user_id FROM deposit_addresses WHERE address=$1 AND coin=$2", [address, coin]);
      if (!addrRes.rows[0]) return;

      const userId = addrRes.rows[0].user_id;

      // Find matching pending conversion
      const txRes = await query(
        "SELECT * FROM transactions WHERE user_id=$1 AND type='convert' AND status='pending' AND coin=$2 ORDER BY created_at DESC LIMIT 1",
        [userId, coin]
      );

      if (txRes.rows[0]) {
        const tx = txRes.rows[0];
        // Credit wallet with net naira
        await query("UPDATE wallets SET balance=balance+$1 WHERE user_id=$2", [tx.net_amount, userId]);
        await query("UPDATE transactions SET status='completed', updated_at=now() WHERE id=$1", [tx.id]);

        const userRes = await query("SELECT full_name, email FROM users WHERE id=$1", [userId]);
        if (userRes.rows[0]) {
          const tmpl = emailTemplates.transactionAlert(userRes.rows[0].full_name, "crypto conversion", tx.net_amount, tx.reference);
          await sendEmail({ to: userRes.rows[0].email, ...tmpl });
        }
        logger.info(`Crypto deposit confirmed: ${coin} ${amountCrypto} for user ${userId}`);
      }
    }
  } catch (err) {
    logger.error("Bitnob webhook error:", err.message);
  }
};
