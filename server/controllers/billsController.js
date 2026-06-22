const bcrypt = require("bcryptjs");
const { query } = require("../config/db");
const vtpass = require("../services/vtpassService");
const { success, error } = require("../utils/response");
const { generateRef } = require("../utils/helpers");
const logger = require("../utils/logger");

const SERVICES = [
  { id: "airtime",     name: "Airtime",      icon: "📱", providers: ["MTN","GLO","AIRTEL","9MOBILE"] },
  { id: "data",        name: "Data Bundle",  icon: "🌐", providers: ["MTN","GLO","AIRTEL","9MOBILE"] },
  { id: "electricity", name: "Electricity",  icon: "⚡", providers: ["EKEDC","IKEDC","BEDC","PHED","AEDC","KEDCO"] },
  { id: "cable",       name: "Cable TV",     icon: "📺", providers: ["DSTV","GOTV","STARTIMES"] },
];

// GET /api/bills/services
exports.getServices = async (req, res) => success(res, { services: SERVICES });

// POST /api/bills/verify  — verify meter/smartcard before payment
exports.verifyBiller = async (req, res) => {
  const { serviceType, provider, accountId } = req.body;
  try {
    let result;
    if (serviceType === "electricity") {
      // VTpass verification is done inside payElectricity — return placeholder here
      result = { customerName: "Meter will be verified at payment" };
    } else if (serviceType === "cable") {
      result = { customerName: "Card will be verified at payment" };
    } else {
      result = { customerName: accountId }; // airtime/data uses phone number directly
    }
    return success(res, { verification: result });
  } catch (err) {
    return error(res, err.message || "Verification failed");
  }
};

// POST /api/bills/pay
exports.payBill = async (req, res) => {
  const { serviceType, provider, accountId, amount, variationCode, pin } = req.body;
  try {
    // 1. Verify PIN
    const userRes = await query("SELECT pin_hash FROM users WHERE id=$1", [req.user.id]);
    if (!userRes.rows[0].pin_hash) return error(res, "Please set a transaction PIN first");
    if (!(await bcrypt.compare(pin, userRes.rows[0].pin_hash)))
      return error(res, "Incorrect PIN", 401);

    // 2. Check wallet balance
    const walletRes = await query("SELECT balance FROM wallets WHERE user_id=$1", [req.user.id]);
    if (parseFloat(walletRes.rows[0].balance) < parseFloat(amount))
      return error(res, "Insufficient wallet balance");

    const ref = generateRef("BILL");

    // 3. Deduct wallet
    await query("UPDATE wallets SET balance=balance-$1 WHERE user_id=$2", [amount, req.user.id]);

    // 4. Process via VTpass
    let vtResult;
    if (serviceType === "airtime")
      vtResult = await vtpass.buyAirtime({ phone: accountId, amount, network: provider });
    else if (serviceType === "data")
      vtResult = await vtpass.buyData({ phone: accountId, network: provider, variationCode, amount });
    else if (serviceType === "electricity")
      vtResult = await vtpass.payElectricity({ meterNumber: accountId, disco: provider, amount, meterType: variationCode || "prepaid" });
    else if (serviceType === "cable")
      vtResult = await vtpass.payCableTV({ smartCardNumber: accountId, provider, variationCode, amount });
    else return error(res, "Unknown service type");

    // 5. Log transaction
    await query(
      `INSERT INTO transactions (user_id, type, status, amount_naira, fee, net_amount, reference, external_ref, description, metadata)
       VALUES ($1,'bill','completed',$2,0,$2,$3,$4,$5,$6)`,
      [req.user.id, amount, ref, vtResult.reference,
       `${provider} ${serviceType}`,
       JSON.stringify({ serviceType, provider, accountId, token: vtResult.token || null })]
    );

    logger.info(`Bill paid: ${provider} ${serviceType} ₦${amount} for user ${req.user.id}`);
    return success(res, {
      reference: ref,
      token:     vtResult.token || null,
      message:   `${provider} ${serviceType} payment successful`,
    });
  } catch (err) {
    // Refund wallet on failure
    try { await query("UPDATE wallets SET balance=balance+$1 WHERE user_id=$2", [req.body.amount, req.user.id]); } catch {}
    logger.error("Bill payment error:", err.message);
    return error(res, err.message || "Payment failed. No funds deducted.", 500);
  }
};

// GET /api/bills/history
exports.getHistory = async (req, res) => {
  const { rows } = await query(
    "SELECT * FROM transactions WHERE user_id=$1 AND type='bill' ORDER BY created_at DESC LIMIT 30",
    [req.user.id]
  );
  return success(res, { transactions: rows });
};

// GET /api/bills/variations?serviceID=mtn-data
exports.getVariations = async (req, res) => {
  const { serviceID } = req.query;
  if (!serviceID) return error(res, "serviceID is required");
  try {
    const variations = await vtpass.getServiceVariations(serviceID);
    return success(res, { variations });
  } catch (err) {
    return success(res, { variations: [] }); // return empty rather than error
  }
};
