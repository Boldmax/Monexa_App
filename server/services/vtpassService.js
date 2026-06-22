const axios = require("axios");
const logger = require("../utils/logger");
const { generateRef } = require("../utils/helpers");

const BASE = process.env.VTPASS_BASE_URL || "https://sandbox.vtpass.com/api";

const vtClient = axios.create({
  baseURL: BASE,
  auth: {
    username: process.env.VTPASS_USERNAME,
    password: process.env.VTPASS_PASSWORD,
  },
  headers: { "Content-Type": "application/json" },
  timeout: 30000,
});

// Get available services
const getServiceVariations = async (serviceID) => {
  const { data } = await vtClient.get(`/service-variations?serviceID=${serviceID}`);
  return data.content?.varations || [];
};

// Buy airtime
const buyAirtime = async ({ phone, amount, network }) => {
  const serviceMap = { MTN: "mtn", GLO: "glo", AIRTEL: "airtel", "9MOBILE": "etisalat" };
  const serviceID = serviceMap[network.toUpperCase()] || network.toLowerCase();
  const request_id = generateRef("VTP");

  const { data } = await vtClient.post("/pay", {
    request_id,
    serviceID,
    amount,
    phone,
  });

  if (data.code !== "000") throw new Error(data.response_description || "Airtime purchase failed");
  logger.info(`Airtime: ${network} ${amount} → ${phone}`);
  return { reference: request_id, status: "completed", data: data.content };
};

// Buy data bundle
const buyData = async ({ phone, network, variationCode, amount }) => {
  const serviceMap = { MTN: "mtn-data", GLO: "glo-data", AIRTEL: "airtel-data", "9MOBILE": "etisalat-data" };
  const serviceID = serviceMap[network.toUpperCase()] || `${network.toLowerCase()}-data`;
  const request_id = generateRef("VTP");

  const { data } = await vtClient.post("/pay", {
    request_id,
    serviceID,
    billersCode: phone,
    variation_code: variationCode,
    amount,
    phone,
  });

  if (data.code !== "000") throw new Error(data.response_description || "Data purchase failed");
  return { reference: request_id, status: "completed", data: data.content };
};

// Pay electricity bill
const payElectricity = async ({ meterNumber, disco, amount, meterType }) => {
  const discoMap = {
    EKEDC: "ekedc", IKEDC: "ikedc", BEDC: "bedc", PHED: "phed",
    AEDC:  "aedc",  KEDCO: "kedco", ENEDCO: "enedco",
  };
  const serviceID = discoMap[disco.toUpperCase()] || disco.toLowerCase();
  const request_id = generateRef("VTP");

  // First verify the meter
  const verifyRes = await vtClient.post("/merchant-verify", {
    billersCode: meterNumber,
    serviceID,
    type: meterType || "prepaid",
  });
  if (!verifyRes.data.content?.Customer_Name)
    throw new Error("Meter number not found. Please check and try again.");

  const customerName = verifyRes.data.content.Customer_Name;

  const { data } = await vtClient.post("/pay", {
    request_id,
    serviceID,
    billersCode: meterNumber,
    variation_code: meterType || "prepaid",
    amount,
    phone: "08000000000", // placeholder — update with user phone
  });

  if (data.code !== "000") throw new Error(data.response_description || "Electricity payment failed");
  return {
    reference: request_id,
    status: "completed",
    customerName,
    token: data.content?.transactions?.token || null,
    data: data.content,
  };
};

// Pay cable TV
const payCableTV = async ({ smartCardNumber, provider, variationCode, amount }) => {
  const providerMap = { DSTV: "dstv", GOTV: "gotv", STARTIMES: "startimes" };
  const serviceID = providerMap[provider.toUpperCase()] || provider.toLowerCase();
  const request_id = generateRef("VTP");

  // Verify smartcard
  const verifyRes = await vtClient.post("/merchant-verify", {
    billersCode: smartCardNumber,
    serviceID,
  });
  if (!verifyRes.data.content?.Customer_Name)
    throw new Error("Smart card number not found.");

  const customerName = verifyRes.data.content.Customer_Name;

  const { data } = await vtClient.post("/pay", {
    request_id,
    serviceID,
    billersCode: smartCardNumber,
    variation_code: variationCode,
    amount,
    phone: "08000000000",
    subscription_type: "change",
  });

  if (data.code !== "000") throw new Error(data.response_description || "Cable TV payment failed");
  return { reference: request_id, status: "completed", customerName, data: data.content };
};

module.exports = { getServiceVariations, buyAirtime, buyData, payElectricity, payCableTV };
