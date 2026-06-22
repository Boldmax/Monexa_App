import React, { useState, useEffect } from "react";
import api from "../api";
import { RefreshCw, CheckCircle, Copy, ArrowRight } from "lucide-react";
import "./FormPage.css";

const COINS = ["BTC", "USDT", "ETH", "SOL", "BNB", "USDC", "TRX"];
const STEPS = { QUOTE: "quote", ADDRESS: "address", DONE: "done" };

export default function Convert() {
  const [coin, setCoin]       = useState("USDT");
  const [amount, setAmount]   = useState("");
  const [rates, setRates]     = useState({});
  const [quote, setQuote]     = useState(null);
  const [address, setAddress] = useState(null);
  const [step, setStep]       = useState(STEPS.QUOTE);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [copied, setCopied]   = useState(false);

  useEffect(() => {
    api.get("/api/rates")
      .then(r => {
        const m = {};
        r.data.rates.forEach(x => { m[x.coin] = x.naira; });
        setRates(m);
      })
      .catch(() => {});
  }, []);

  const estimate = () => {
    if (!amount || isNaN(amount) || !rates[coin]) return "";
    const gross = parseFloat(amount) * rates[coin];
    return gross > 0
      ? `≈ ₦${(gross * 0.995).toLocaleString(undefined, { maximumFractionDigits: 0 })}`
      : "";
  };

  const handleGetQuote = async () => {
    setError("");
    if (!amount || isNaN(amount) || parseFloat(amount) <= 0) {
      setError("Please enter a valid amount."); return;
    }
    setLoading(true);
    try {
      const { data } = await api.post("/api/rates/quote", { coin, amount: parseFloat(amount) });
      setQuote(data.quote);
      setStep(STEPS.ADDRESS);
    } catch (e) {
      setError(e.response?.data?.message || "Could not get quote. Try again.");
    }
    setLoading(false);
  };

  const handleGetAddress = async () => {
    setError("");
    setLoading(true);
    try {
      const { data } = await api.get(`/api/convert/address/${coin}`);
      setAddress(data.address);
      setStep(STEPS.DONE);
    } catch (e) {
      setError(e.response?.data?.message || "Could not generate deposit address. Try again.");
    }
    setLoading(false);
  };

  const copyAddress = () => {
    const addr = address?.address || address;
    navigator.clipboard.writeText(addr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const reset = () => {
    setStep(STEPS.QUOTE);
    setQuote(null);
    setAddress(null);
    setAmount("");
    setError("");
  };

  const stepList = [STEPS.QUOTE, STEPS.ADDRESS, STEPS.DONE];
  const stepLabels = ["Get Quote", "Review", "Send Crypto"];

  return (
    <div className="formpage anim-up">
      <div className="page-head">
        <h1 className="page-title">Convert Crypto</h1>
        <p className="page-sub">Sell your crypto and receive naira in your bank account.</p>
      </div>

      {/* Step indicator */}
      <div className="steps-bar">
        {stepLabels.map((s, i) => (
          <div key={s} className={[
            "step-item",
            i < stepList.indexOf(step) ? "active" : "",
            i === stepList.indexOf(step) ? "current" : "",
          ].join(" ")}>
            <div className="step-dot">{i + 1}</div>
            <span>{s}</span>
          </div>
        ))}
      </div>

      <div className="form-layout">

        {/* ── STEP 1: Quote ── */}
        {step === STEPS.QUOTE && (
          <div className="card form-card">
            <div className="field">
              <label className="label">Select Coin</label>
              <div className="coin-grid">
                {COINS.map(c => (
                  <button key={c}
                    className={`coin-btn ${coin === c ? "active" : ""}`}
                    onClick={() => { setCoin(c); setError(""); }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="label">Amount ({coin})</label>
              <div className="input-wrap">
                <input className="input" type="number" min="0"
                  placeholder={`e.g. ${coin === "BTC" ? "0.001" : "50"}`}
                  value={amount}
                  onChange={e => { setAmount(e.target.value); setError(""); }} />
                {amount && rates[coin] && (
                  <span className="input-hint">{estimate()}</span>
                )}
              </div>
            </div>

            <div className="rate-info">
              <span className="rate-info-label">Current Rate</span>
              <span className="rate-info-val">
                1 {coin} = ₦{(rates[coin] || 0).toLocaleString()}
              </span>
            </div>

            {error && <p className="msg-error">{error}</p>}

            <button className="btn btn-primary btn-full btn-lg"
              onClick={handleGetQuote} disabled={loading}>
              {loading
                ? <><RefreshCw size={16} className="spin-icon" /> Getting quote…</>
                : <>Get Quote <ArrowRight size={16} /></>}
            </button>
          </div>
        )}

        {/* ── STEP 2: Review quote ── */}
        {step === STEPS.ADDRESS && quote && (
          <div className="card form-card anim-up">
            <h3 className="card-section-title">Review Your Quote</h3>
            <div className="result-rows">
              {[
                ["You Sell",     `${quote.amount} ${quote.coin}`],
                ["Rate",         `₦${Number(quote.rateNaira).toLocaleString()}`],
                ["Gross Amount", `₦${Number(quote.grossNaira).toLocaleString()}`],
                ["Platform Fee", `₦${Number(quote.fee).toLocaleString()} (0.5%)`],
              ].map(([k, v]) => (
                <div key={k} className="result-row">
                  <span className="result-key">{k}</span>
                  <span className="result-val">{v}</span>
                </div>
              ))}
            </div>
            <div className="result-payout">
              <span>You Receive</span>
              <span className="payout-val">₦{Number(quote.netNaira).toLocaleString()}</span>
            </div>
            <p className="quote-expiry">⏱ Quote valid for 60 seconds</p>

            {error && <p className="msg-error">{error}</p>}

            <div style={{ display: "flex", gap: 10 }}>
              <button className="btn btn-outline" onClick={reset} style={{ flex: 1 }}>
                Back
              </button>
              <button className="btn btn-primary" onClick={handleGetAddress}
                disabled={loading} style={{ flex: 2 }}>
                {loading
                  ? <><RefreshCw size={16} className="spin-icon" /> Generating…</>
                  : <>Confirm & Get Address <ArrowRight size={16} /></>}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Deposit address ── */}
        {step === STEPS.DONE && address && (
          <div className="card form-card anim-up">
            <div className="result-header">
              <CheckCircle size={28} color="var(--green)" />
              <div>
                <p className="result-title">Send {coin} to this address</p>
                <p className="result-sub">We credit your wallet once confirmed on-chain</p>
              </div>
            </div>
            <div className="divider" />

            {/* Sandbox warning */}
            {address.sandbox && (
              <div className="msg-error" style={{ marginBottom: 12 }}>
                ⚠ Sandbox mode — this is a TEST address. Do not send real funds.
              </div>
            )}

            <div className="field">
              <label className="label">Your {coin} Deposit Address</label>
              <div className="address-box">
                <span className="address-text">{address.address || address}</span>
                <button className="btn btn-outline copy-btn" onClick={copyAddress}>
                  {copied
                    ? <><CheckCircle size={14} /> Copied!</>
                    : <><Copy size={14} /> Copy</>}
                </button>
              </div>
              {address.network && (
                <p className="address-network">
                  Network: <strong>{address.network}</strong> — only send {coin} on this network
                </p>
              )}
            </div>

            <div className="result-payout" style={{ marginTop: 8 }}>
              <span>You will receive</span>
              <span className="payout-val">
                ₦{Number(quote?.netNaira || 0).toLocaleString()}
              </span>
            </div>

            <div className="info-box">
              <p>📌 Send exactly <strong>{quote?.amount} {coin}</strong></p>
              <p>⏱ Confirmation takes 2–30 minutes depending on network</p>
              <p>💳 Naira will be credited to your MEGASNELLS wallet</p>
              <p>🔒 This address is unique to your account</p>
            </div>

            <button className="btn btn-outline btn-full" onClick={reset}>
              Convert Another Coin
            </button>
          </div>
        )}

        {/* Right panel */}
        <div className="card side-info">
          <h3 className="card-section-title">How It Works</h3>
          <div className="how-steps">
            {[
              { n: "1", t: "Get a Quote",       d: "Enter amount and see exactly how much naira you'll receive." },
              { n: "2", t: "Get Your Address",  d: "We generate a unique deposit address for your account." },
              { n: "3", t: "Send Crypto",        d: "Send to the address. We detect it automatically on-chain." },
              { n: "4", t: "Receive Naira",      d: "Naira is credited to your wallet within minutes." },
            ].map(s => (
              <div key={s.n} className="how-step">
                <div className="how-num">{s.n}</div>
                <div>
                  <p className="how-title">{s.t}</p>
                  <p className="how-desc">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="divider" />
          <div className="rate-info">
            <span className="rate-info-label">Platform Fee</span>
            <span className="rate-info-val">0.5% only</span>
          </div>
        </div>

      </div>
    </div>
  );
}
