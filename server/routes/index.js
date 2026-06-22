const express = require("express");
const { body, param } = require("express-validator");
const router = express.Router();

const authCtrl     = require("../controllers/authController");
const ratesCtrl    = require("../controllers/ratesController");
const convertCtrl  = require("../controllers/convertController");
const transferCtrl = require("../controllers/transferController");
const billsCtrl    = require("../controllers/billsController");
const userCtrl     = require("../controllers/userController");
const webhookCtrl  = require("../controllers/webhookController");

const { authenticate, requireVerified } = require("../middleware/auth");
const { authLimiter, transactionLimiter, validate } = require("../middleware/security");

// ── Auth ────────────────────────────────────────────────────────────
router.post("/auth/register", authLimiter, [
  body("fullName").trim().isLength({ min: 2 }).withMessage("Full name required"),
  body("email").isEmail().normalizeEmail().withMessage("Valid email required"),
  body("phone").matches(/^(\+234|0)[789][01]\d{8}$/).withMessage("Valid Nigerian phone required"),
  body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
], validate, authCtrl.register);

router.post("/auth/login", authLimiter, [
  body("email").isEmail().normalizeEmail(),
  body("password").notEmpty(),
], validate, authCtrl.login);

router.post("/auth/verify-email", authenticate, [body("otp").isLength({ min: 6, max: 6 })], validate, authCtrl.verifyEmail);
router.post("/auth/refresh",      [body("refreshToken").notEmpty()], validate, authCtrl.refresh);
router.post("/auth/logout",       authenticate, authCtrl.logout);
router.post("/auth/forgot-password", authLimiter, [body("email").isEmail()], validate, authCtrl.forgotPassword);
router.post("/auth/reset-password", authLimiter, [
  body("email").isEmail().normalizeEmail(),
  body("otp").isLength({ min: 6, max: 6 }),
  body("newPassword").isLength({ min: 8 }),
], validate, authCtrl.resetPassword);

// ── Rates (public) ──────────────────────────────────────────────────
router.get("/rates",          ratesCtrl.getRates);
router.post("/rates/quote",   [body("coin").notEmpty(), body("amount").isNumeric()], validate, ratesCtrl.getQuote);

// ── Convert (auth required) ─────────────────────────────────────────
router.get("/convert/address/:coin", authenticate, requireVerified,
  [param("coin").isAlpha().isLength({ min: 2, max: 5 })], validate, convertCtrl.getDepositAddress);
router.post("/convert/initiate", authenticate, requireVerified, transactionLimiter, [
  body("coin").notEmpty(),
  body("amountCrypto").isNumeric(),
  body("bankAccountId").isUUID(),
], validate, convertCtrl.initiateConversion);
router.get("/convert/history", authenticate, convertCtrl.getHistory);

// ── Transfer ────────────────────────────────────────────────────────
router.get("/transfer/banks",          authenticate, transferCtrl.getBanks);
router.post("/transfer/verify-account", authenticate, [
  body("accountNumber").isLength({ min: 10, max: 10 }),
  body("bankCode").notEmpty(),
], validate, transferCtrl.verifyAccount);
router.post("/transfer/save-bank", authenticate, [
  body("bankName").notEmpty(), body("bankCode").notEmpty(),
  body("accountNumber").isLength({ min: 10, max: 10 }),
  body("accountName").notEmpty(),
], validate, transferCtrl.saveBankAccount);
router.get("/transfer/saved-banks", authenticate, transferCtrl.getSavedBanks);
router.post("/transfer/send", authenticate, requireVerified, transactionLimiter, [
  body("bankAccountId").isUUID(),
  body("amount").isNumeric().custom(v => v >= 100).withMessage("Minimum transfer is ₦100"),
  body("pin").isLength({ min: 4, max: 6 }),
], validate, transferCtrl.sendMoney);
router.get("/transfer/history",    authenticate, transferCtrl.getHistory);
router.delete("/transfer/bank/:id",  authenticate, transferCtrl.deleteBankAccount);

// ── Bills ───────────────────────────────────────────────────────────
router.get("/bills/services",    billsCtrl.getServices);
router.get("/bills/variations",  billsCtrl.getVariations);
router.post("/bills/verify",    authenticate, billsCtrl.verifyBiller);
router.post("/bills/pay", authenticate, requireVerified, transactionLimiter, [
  body("serviceType").isIn(["airtime","data","electricity","cable"]),
  body("provider").notEmpty(),
  body("accountId").notEmpty(),
  body("amount").isNumeric().custom(v => v >= 50).withMessage("Minimum is ₦50"),
  body("pin").isLength({ min: 4, max: 6 }),
], validate, billsCtrl.payBill);
router.get("/bills/history", authenticate, billsCtrl.getHistory);

// ── User & Wallet ───────────────────────────────────────────────────
router.get("/user/profile",      authenticate, userCtrl.getProfile);
router.get("/user/wallet",       authenticate, userCtrl.getWallet);
router.post("/user/set-pin", authenticate, [
  body("pin").matches(/^\d{4,6}$/).withMessage("PIN must be 4–6 digits"),
  body("password").notEmpty(),
], validate, userCtrl.setPin);
router.get("/user/transactions",   authenticate, userCtrl.getTransactions);
router.post("/user/credit-wallet", authenticate, userCtrl.creditWallet);
router.post("/user/change-password", authenticate, [
  body("currentPassword").notEmpty(),
  body("newPassword").isLength({ min: 8 }),
], validate, userCtrl.changePassword);

// ── Webhooks (raw body, no auth) ────────────────────────────────────
router.post("/webhooks/flutterwave", webhookCtrl.flutterwaveWebhook);
router.post("/webhooks/bitnob",      webhookCtrl.bitnobWebhook);

module.exports = router;

// ── Wallet funding routes ────────────────────────────────────────────────────
const walletCtrl = require("../controllers/walletController");
router.post("/wallet/initiate-funding",      authenticate, requireVerified, walletCtrl.initiateFunding);
router.get("/wallet/verify-funding/:reference", authenticate, walletCtrl.verifyFunding);

// ── Admin routes ─────────────────────────────────────────────────────────────
const adminCtrl    = require("../controllers/admin/adminController");
const feedbackCtrl = require("../controllers/admin/feedbackController");
const { requireAdmin } = require("../middleware/auth");

// User feedback (authenticated users)
router.post("/feedback",      authenticate, [body("subject").notEmpty(), body("message").notEmpty()], validate, feedbackCtrl.submitFeedback);
router.get("/feedback/mine",  authenticate, feedbackCtrl.getMyFeedback);

// Admin dashboard
router.get("/admin/dashboard",                    authenticate, requireAdmin, adminCtrl.getDashboard);

// Admin user management
router.get("/admin/users",                        authenticate, requireAdmin, adminCtrl.getUsers);
router.get("/admin/users/:id",                    authenticate, requireAdmin, adminCtrl.getUserDetail);
router.patch("/admin/users/:id/status",           authenticate, requireAdmin, adminCtrl.updateUserStatus);
router.delete("/admin/users/:id",                 authenticate, requireAdmin, adminCtrl.deleteUser);
router.post("/admin/users/:id/credit",            authenticate, requireAdmin, adminCtrl.creditUserWallet);
router.patch("/admin/users/:id/make-admin",       authenticate, requireAdmin, adminCtrl.makeAdmin);

// Admin transaction view
router.get("/admin/transactions",                 authenticate, requireAdmin, adminCtrl.getTransactions);

// Admin feedback management
router.get("/admin/feedback",                     authenticate, requireAdmin, adminCtrl.getFeedback);
router.patch("/admin/feedback/:id",               authenticate, requireAdmin, adminCtrl.updateFeedback);
