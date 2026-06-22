const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const hpp = require("hpp");
const { validationResult } = require("express-validator");
const { error } = require("../utils/response");

// Helmet with sensible defaults
const helmetConfig = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc:  ["'self'"],
      styleSrc:   ["'self'", "'unsafe-inline'"],
      imgSrc:     ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "https://api.coingecko.com"],
    },
  },
  crossOriginEmbedderPolicy: false,
});

// Rate limiters
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  message: { success: false, message: "Too many requests. Please wait a moment." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { success: false, message: "Too many login attempts. Try again in 15 minutes." },
});

const transactionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { success: false, message: "Too many transaction requests. Please slow down." },
});

// Validation error handler — call at the top of any route that uses express-validator
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return error(res, "Validation failed", 422, errors.array().map((e) => ({ field: e.path, message: e.msg })));
  }
  next();
};

module.exports = { helmetConfig, globalLimiter, authLimiter, transactionLimiter, hpp, validate };
