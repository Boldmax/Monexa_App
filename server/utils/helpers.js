const { v4: uuidv4 } = require("uuid");

const generateRef = (prefix = "MGS") => {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substr(2, 5).toUpperCase();
  return `${prefix}-${ts}-${rand}`;
};

const generateOTP = (length = 6) =>
  Math.floor(10 ** (length - 1) + Math.random() * 9 * 10 ** (length - 1)).toString();

module.exports = { generateRef, generateOTP };
