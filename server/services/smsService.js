const axios = require("axios");
const logger = require("../utils/logger");

const sendOTP = async (phone, otp, purpose = "verification") => {
  const message = `Your Monexa ${purpose} code is: ${otp}. Valid for 10 minutes. Do not share this code.`;

  try {
    const { data } = await axios.post("https://api.ng.termii.com/api/sms/send", {
      to:      phone,
      from:    process.env.TERMII_SENDER_ID || "Monexa",
      sms:     message,
      type:    "plain",
      api_key: process.env.TERMII_API_KEY,
      channel: "generic",
    });

    if (data.code !== "ok") throw new Error(data.message);
    logger.info(`OTP sent to ${phone}`);
    return true;
  } catch (err) {
    logger.error("SMS send failed:", err.message);
    // Don't throw — log and let the caller handle gracefully
    return false;
  }
};

module.exports = { sendOTP };
