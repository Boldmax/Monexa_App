const { getLiveRates, getRate } = require("../services/ratesService");
const { success, error } = require("../utils/response");

// GET /api/rates
exports.getRates = async (req, res) => {
  try {
    const rates = await getLiveRates();
    const formatted = Object.entries(rates).map(([coin, data]) => ({
      coin,
      naira:     data.naira,
      usd:       data.usd,
      change24h: data.change24h || "0.00",
      updatedAt: data.updatedAt,
    }));
    return success(res, { rates: formatted, source: "coingecko" });
  } catch (err) {
    return error(res, "Failed to fetch rates", 500);
  }
};

// POST /api/rates/convert  (quote only, no actual transaction)
exports.getQuote = async (req, res) => {
  const { coin, amount } = req.body;
  try {
    const rate = await getRate(coin);
    if (!rate) return error(res, "Unsupported coin");
    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) return error(res, "Invalid amount");

    const gross    = parseFloat(amount) * rate.naira;
    const fee      = gross * 0.005;       // 0.5% platform fee
    const net      = gross - fee;

    return success(res, {
      quote: {
        coin:       coin.toUpperCase(),
        amount:     parseFloat(amount),
        rateNaira:  rate.naira,
        rateUSD:    rate.usd,
        grossNaira: gross.toFixed(2),
        fee:        fee.toFixed(2),
        netNaira:   net.toFixed(2),
        expiry:     new Date(Date.now() + 60 * 1000).toISOString(), // quote valid 60s
      },
    });
  } catch (err) {
    return error(res, "Quote failed", 500);
  }
};
