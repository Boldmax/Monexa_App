const bcrypt = require("bcryptjs");
const { query } = require("../config/db");
const flw = require("../services/flutterwaveService");
const { success, error } = require("../utils/response");
const { generateRef } = require("../utils/helpers");
const logger = require("../utils/logger");

const flwConfigured = () => (process.env.FLW_SECRET_KEY || "").length > 10;

// GET /api/transfer/banks
// Always fetch from Flutterwave so codes are always correct
exports.getBanks = async (req, res) => {
  try {
    if (!flwConfigured()) return success(res, { banks: FALLBACK_BANKS });
    const banks = await flw.getBanks();
    return success(res, { banks });
  } catch (err) {
    logger.error("getBanks error:", err.message);
    // Return fallback so UI still works
    return success(res, { banks: FALLBACK_BANKS });
  }
};

// POST /api/transfer/verify-account
exports.verifyAccount = async (req, res) => {
  const { accountNumber, bankCode } = req.body;
  try {
    if (!flwConfigured()) {
      return success(res, {
        account: { accountName: "SANDBOX TEST ACCOUNT", accountNumber }
      });
    }
    const result = await flw.verifyBankAccount(accountNumber, bankCode);
    return success(res, { account: result });
  } catch (err) {
    logger.error("verifyAccount error:", err.response?.data || err.message);
    return error(res, "Account not found. Check the account number and selected bank.");
  }
};

// POST /api/transfer/save-bank
exports.saveBankAccount = async (req, res) => {
  const { bankName, bankCode, accountNumber, accountName } = req.body;
  try {
    const count = await query(
      "SELECT COUNT(*) FROM bank_accounts WHERE user_id=$1", [req.user.id]
    );
    if (parseInt(count.rows[0].count) >= 5)
      return error(res, "Maximum 5 bank accounts allowed");

    let rows;
    try {
      const result = await query(
        `INSERT INTO bank_accounts (user_id, bank_name, bank_code, account_number, account_name)
         VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [req.user.id, bankName, bankCode, accountNumber, accountName]
      );
      rows = result.rows;
    } catch (insertErr) {
      if (insertErr.code === "23505") {
        // Already exists — update the bank code in case it changed, then return it
        const updated = await query(
          `UPDATE bank_accounts SET bank_code=$1, bank_name=$2, account_name=$3
           WHERE user_id=$4 AND account_number=$5 RETURNING *`,
          [bankCode, bankName, accountName, req.user.id, accountNumber]
        );
        return success(res, { account: updated.rows[0] }, "Bank account saved", 201);
      }
      throw insertErr;
    }
    return success(res, { account: rows[0] }, "Bank account saved", 201);
  } catch (err) {
    logger.error("saveBankAccount error:", err.message);
    return error(res, "Failed to save account", 500);
  }
};

// GET /api/transfer/saved-banks
exports.getSavedBanks = async (req, res) => {
  try {
    const { rows } = await query(
      "SELECT * FROM bank_accounts WHERE user_id=$1 ORDER BY created_at DESC",
      [req.user.id]
    );
    return success(res, { accounts: rows });
  } catch (err) {
    return error(res, "Could not load saved accounts", 500);
  }
};

// POST /api/transfer/send
exports.sendMoney = async (req, res) => {
  const { bankAccountId, amount, pin, narration } = req.body;

  logger.info(`Transfer attempt: user=${req.user.id} amount=${amount}`);

  try {
    // 1. Verify PIN
    const userRes = await query("SELECT pin_hash FROM users WHERE id=$1", [req.user.id]);
    if (!userRes.rows[0]?.pin_hash)
      return error(res, "Please set a transaction PIN first. Go to Profile → Set PIN.");

    const pinOk = await bcrypt.compare(String(pin), userRes.rows[0].pin_hash);
    if (!pinOk) return error(res, "Incorrect PIN", 401);

    // 2. Check balance
    const walletRes = await query("SELECT balance FROM wallets WHERE user_id=$1", [req.user.id]);
    const balance  = parseFloat(walletRes.rows[0]?.balance || 0);
    const txAmount = parseFloat(amount);
    if (balance < txAmount)
      return error(res, `Insufficient balance. Available: ₦${balance.toLocaleString()}`);

    // 3. Get bank account
    const bankRes = await query(
      "SELECT * FROM bank_accounts WHERE id=$1 AND user_id=$2",
      [bankAccountId, req.user.id]
    );
    if (!bankRes.rows[0]) return error(res, "Bank account not found");
    const bank = bankRes.rows[0];

    logger.info(`Sending ₦${txAmount} to ${bank.account_name} | ${bank.bank_name} | ${bank.account_number} | code: ${bank.bank_code}`);

    // 4. Re-verify the account with Flutterwave right before sending
    // This catches wrong bank codes saved previously
    if (flwConfigured()) {
      try {
        const verified = await flw.verifyBankAccount(bank.account_number, bank.bank_code);
        logger.info(`Account verified: ${verified.accountName}`);
        // Update saved name if different
        if (verified.accountName && verified.accountName !== "N/A") {
          await query(
            "UPDATE bank_accounts SET account_name=$1 WHERE id=$2",
            [verified.accountName, bank.id]
          );
          bank.account_name = verified.accountName;
        }
      } catch (verifyErr) {
        logger.error("Pre-transfer account verification failed:", verifyErr.message);
        return error(res,
          "Could not verify the destination account. Please remove this bank account and add it again by searching for the correct bank.",
          400
        );
      }
    }

    const ref = generateRef("TRF");

    // 5. Deduct wallet
    await query(
      "UPDATE wallets SET balance=balance-$1, locked=locked+$1 WHERE user_id=$2",
      [txAmount, req.user.id]
    );

    // 6. Save transaction
    await query(
      `INSERT INTO transactions
         (user_id, type, status, amount_naira, fee, net_amount, reference, description, metadata)
       VALUES ($1,'transfer','processing',$2,0,$2,$3,$4,$5)`,
      [req.user.id, txAmount, ref, narration || "Bank Transfer",
       JSON.stringify({ bankName: bank.bank_name, accountNumber: bank.account_number, accountName: bank.account_name, bankCode: bank.bank_code })]
    );

    // 7. Sandbox mode
    if (!flwConfigured()) {
      await query("UPDATE transactions SET status='completed' WHERE reference=$1", [ref]);
      await query("UPDATE wallets SET locked=GREATEST(locked-$1,0) WHERE user_id=$2", [txAmount, req.user.id]);
      return success(res, { reference: ref, estimatedTime: "Instant (sandbox)", sandbox: true },
        "Transfer successful (sandbox — no real money moved)");
    }

    // 8. Real Flutterwave transfer
    const flwResult = await flw.initiateTransfer({
      accountNumber: bank.account_number,
      bankCode:      bank.bank_code,
      accountName:   bank.account_name,
      amount:        txAmount,
      reference:     ref,
      narration:     narration || "Monexa Transfer",
    });

    await query("UPDATE transactions SET external_ref=$1 WHERE reference=$2",
      [String(flwResult.flwRef), ref]);

    logger.info(`Transfer initiated: ${ref}`);
    return success(res, { reference: ref, estimatedTime: "1–3 minutes" },
      "Transfer initiated successfully");

  } catch (err) {
    logger.error("Transfer error:", err.message);
    if (err.response?.data) logger.error("FLW error detail:", JSON.stringify(err.response.data));

    // Refund
    try {
      await query(
        "UPDATE wallets SET balance=balance+$1, locked=GREATEST(locked-$1,0) WHERE user_id=$2",
        [parseFloat(amount), req.user.id]
      );
    } catch (re) { logger.error("Refund failed:", re.message); }

    return error(res, err.message || "Transfer failed. Funds have been returned.", 500);
  }
};

// GET /api/transfer/history
exports.getHistory = async (req, res) => {
  try {
    const { rows } = await query(
      "SELECT * FROM transactions WHERE user_id=$1 AND type='transfer' ORDER BY created_at DESC LIMIT 30",
      [req.user.id]
    );
    return success(res, { transactions: rows });
  } catch (err) {
    return error(res, "Could not load history", 500);
  }
};

// ── Correct Flutterwave bank codes ────────────────────────────────────────────
const FALLBACK_BANKS = [
  { name: "Access Bank",               code: "044"    },
  { name: "Citibank Nigeria",          code: "023"    },
  { name: "Ecobank Nigeria",           code: "050"    },
  { name: "Fidelity Bank",             code: "070"    },
  { name: "First Bank of Nigeria",     code: "011"    },
  { name: "First City Monument Bank",  code: "214"    },
  { name: "GTBank",                    code: "058"    },
  { name: "Heritage Bank",             code: "030"    },
  { name: "Keystone Bank",             code: "082"    },
  { name: "Kuda Bank",                 code: "50211"  },
  { name: "Moniepoint MFB",            code: "50515"  },
  { name: "Opay",                      code: "100004" },
  { name: "Palmpay",                   code: "100033" },
  { name: "Polaris Bank",              code: "076"    },
  { name: "Providus Bank",             code: "101"    },
  { name: "Stanbic IBTC Bank",         code: "221"    },
  { name: "Standard Chartered",        code: "068"    },
  { name: "Sterling Bank",             code: "232"    },
  { name: "UBA",                       code: "033"    },
  { name: "Union Bank",                code: "032"    },
  { name: "Unity Bank",                code: "215"    },
  { name: "VFD Microfinance Bank",     code: "566"    },
  { name: "Wema Bank",                 code: "035"    },
  { name: "Zenith Bank",               code: "057"    },
];

// DELETE /api/transfer/bank/:id
exports.deleteBankAccount = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await query(
      "DELETE FROM bank_accounts WHERE id=$1 AND user_id=$2 RETURNING id",
      [id, req.user.id]
    );
    if (!result.rows[0])
      return error(res, "Account not found or does not belong to you", 404);

    return success(res, { id }, "Bank account removed");
  } catch (err) {
    logger.error("deleteBankAccount error:", err.message);
    return error(res, "Failed to remove account", 500);
  }
};
