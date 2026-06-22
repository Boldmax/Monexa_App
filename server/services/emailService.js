const nodemailer = require("nodemailer");
const logger = require("../utils/logger");

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  const port = parseInt(process.env.SMTP_PORT || "465");
  const secure = port === 465; // true for 465, false for 587

  transporter = nodemailer.createTransport({
    host:   process.env.SMTP_HOST || "smtp.resend.com",
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    debug: process.env.NODE_ENV !== "production", // log SMTP traffic in dev
    logger: process.env.NODE_ENV !== "production",
  });

  return transporter;
};

const sendEmail = async ({ to, subject, html }) => {
  // Guard: don't attempt if SMTP is not configured
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    logger.warn(`Email skipped (SMTP not configured): "${subject}" → ${to}`);
    return;
  }

  try {
    const info = await getTransporter().sendMail({
      from: `"Monexa" <${process.env.EMAIL_FROM || process.env.SMTP_USER}>`,
      to,
      subject,
      html,
    });
    logger.info(`Email sent to ${to} | subject: "${subject}" | messageId: ${info.messageId}`);
  } catch (err) {
    // Log the full error so you can see exactly what went wrong
    logger.error(`Email send failed to ${to}: ${err.message}`);
    logger.error(`SMTP config → host:${process.env.SMTP_HOST} port:${process.env.SMTP_PORT} user:${process.env.SMTP_USER ? "set" : "MISSING"} pass:${process.env.SMTP_PASS ? "set" : "MISSING"}`);
  }
};

const emailTemplates = {
  verifyEmail: (name, otp) => ({
    subject: "Verify your Monexa account",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#080e0b;color:#e8f5ed;padding:32px;border-radius:12px;">
        <h2 style="color:#22c55e;font-size:22px;">Welcome to Monexa, ${name}!</h2>
        <p style="color:#8fad97;margin:16px 0;">Use the code below to verify your email address:</p>
        <div style="background:#162019;border:1px solid rgba(74,222,128,0.2);border-radius:8px;padding:20px;text-align:center;margin:20px 0;">
          <span style="font-size:36px;font-weight:800;letter-spacing:0.2em;color:#4ade80;">${otp}</span>
        </div>
        <p style="color:#506857;font-size:13px;">This code expires in 10 minutes. Do not share it with anyone.</p>
      </div>`,
  }),

  transactionAlert: (name, type, amount, ref) => ({
    subject: `Transaction ${type} — Monexa`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#080e0b;color:#e8f5ed;padding:32px;border-radius:12px;">
        <h2 style="color:#22c55e;">Transaction Alert</h2>
        <p style="color:#8fad97;">Hi ${name}, your ${type} of <strong style="color:#fbbf24;">₦${Number(amount).toLocaleString()}</strong> was successful.</p>
        <p style="color:#506857;font-size:13px;">Reference: ${ref}</p>
      </div>`,
  }),

  passwordReset: (name, otp) => ({
    subject: "Reset your Monexa password",
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#080e0b;color:#e8f5ed;padding:32px;border-radius:12px;">
        <h2 style="color:#22c55e;">Password Reset</h2>
        <p style="color:#8fad97;">Hi ${name}, your password reset code is:</p>
        <div style="background:#162019;border:1px solid rgba(74,222,128,0.2);border-radius:8px;padding:20px;text-align:center;margin:20px 0;">
          <span style="font-size:36px;font-weight:800;letter-spacing:0.2em;color:#4ade80;">${otp}</span>
        </div>
        <p style="color:#506857;font-size:13px;">Expires in 10 minutes. If you didn't request this, ignore this email.</p>
      </div>`,
  }),
};

module.exports = { sendEmail, emailTemplates };
