import React, { useState, useEffect, useRef } from "react";
import api from "../api";
//import { useAuth } from "../context/AuthContext";
import { CheckCircle, RefreshCw, ArrowRight, Wallet, Shield, Zap, Clock } from "lucide-react";
import "./FundWallet.css";

const QUICK_AMOUNTS = [1000, 2000, 5000, 10000, 20000, 50000];

export default function FundWallet() {
  //const { user }              = useAuth();
  const [wallet, setWallet]   = useState(null);
  const [amount, setAmount]   = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [step, setStep]       = useState("form"); // form | processing | success
  const [txRef, setTxRef]     = useState(null);
  const pollRef               = useRef(null);

  useEffect(() => {
    api.get("/api/user/wallet").then(r => setWallet(r.data.wallet)).catch(() => {});
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const handleFund = async () => {
    setError("");
    const amt = parseFloat(amount);
    if (!amt || amt < 100)  { setError("Minimum funding amount is ₦100."); return; }
    if (amt > 5000000)      { setError("Maximum single funding is ₦5,000,000."); return; }
    setLoading(true);
    try {
      const { data } = await api.post("/api/wallet/initiate-funding", { amount: amt });
      setTxRef(data.reference);
      // Open Flutterwave payment in new tab
      window.open(data.paymentLink, "_blank");
      setStep("processing");
      // Poll for confirmation every 5 seconds
      pollRef.current = setInterval(async () => {
        try {
          const res = await api.get(`/api/wallet/verify-funding/${data.reference}`);
          if (res.data.status === "completed") {
            clearInterval(pollRef.current);
            setWallet(w => ({ ...w, balance: res.data.newBalance }));
            setStep("success");
          }
        } catch {}
      }, 5000);
      // Stop polling after 15 minutes
      setTimeout(() => { if (pollRef.current) clearInterval(pollRef.current); }, 15 * 60 * 1000);
    } catch (e) {
      setError(e.response?.data?.message || "Could not initiate payment. Please try again.");
    }
    setLoading(false);
  };

  const handleVerifyManually = async () => {
    if (!txRef) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/wallet/verify-funding/${txRef}`);
      if (data.status === "completed") {
        clearInterval(pollRef.current);
        setWallet(w => ({ ...w, balance: data.newBalance }));
        setStep("success");
      } else {
        setError("Payment not confirmed yet. Please complete payment in the browser tab, then try again.");
      }
    } catch {
      setError("Could not verify payment. Try again in a moment.");
    }
    setLoading(false);
  };

  const reset = () => {
    setStep("form"); setAmount(""); setError(""); setTxRef(null);
    clearInterval(pollRef.current);
    api.get("/api/user/wallet").then(r => setWallet(r.data.wallet)).catch(() => {});
  };

  return (
    <div className="fundpage anim-up">
      <div className="page-head">
        <h1 className="page-title">Fund Wallet</h1>
        <p className="page-sub">Add money to your Monexa wallet from your bank account</p>
      </div>

      {/* Wallet balance strip */}
      <div className="fund-balance-strip">
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <Wallet size={18} color="var(--green-light)" />
          <div>
            <p style={{ fontSize:11, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:"0.06em" }}>Current Balance</p>
            <p style={{ fontFamily:"var(--font-head)", fontSize:22, fontWeight:800, color:"var(--green-light)" }}>
              ₦{wallet ? Number(wallet.balance).toLocaleString() : "—"}
            </p>
          </div>
        </div>
        {wallet?.locked > 0 && (
          <p style={{ fontSize:12, color:"var(--gold)" }}>
            + ₦{Number(wallet.locked).toLocaleString()} pending
          </p>
        )}
      </div>

      <div className="fund-layout">
        {/* ── FORM ── */}
        {step === "form" && (
          <div className="card form-card">
            <div className="field">
              <label className="label">Quick Select</label>
              <div className="quick-amounts">
                {QUICK_AMOUNTS.map(q => (
                  <button key={q}
                    className={`quick-amount-btn ${parseFloat(amount)===q?"active":""}`}
                    onClick={() => setAmount(String(q))}>
                    ₦{q.toLocaleString()}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label className="label">Or Enter Custom Amount (₦)</label>
              <input className="input" type="number" min="100" max="5000000"
                placeholder="e.g. 15000"
                value={amount}
                onChange={e => { setAmount(e.target.value); setError(""); }}
                style={{ fontSize:20, fontWeight:700 }} />
              {amount && parseFloat(amount) >= 100 && (
                <p style={{ fontSize:12, color:"var(--text-muted)", marginTop:4 }}>
                  You will fund your wallet with <strong style={{color:"var(--green-light)"}}>
                    ₦{Number(amount).toLocaleString()}
                  </strong>
                </p>
              )}
            </div>

            <div className="fund-info-row">
              <div className="fund-info-item">
                <Zap size={14} color="var(--green-light)" />
                <span>Instant credit</span>
              </div>
              <div className="fund-info-item">
                <Shield size={14} color="var(--green-light)" />
                <span>Secured by Flutterwave</span>
              </div>
              <div className="fund-info-item">
                <Clock size={14} color="var(--green-light)" />
                <span>No hidden charges</span>
              </div>
            </div>

            {error && <p className="msg-error">{error}</p>}

            <button className="btn btn-primary btn-full btn-lg"
              onClick={handleFund} disabled={loading || !amount || parseFloat(amount) < 100}>
              {loading
                ? <><RefreshCw size={16} className="spin-icon" /> Preparing payment…</>
                : <>Pay ₦{amount ? Number(amount).toLocaleString() : "0"} <ArrowRight size={16} /></>}
            </button>

            <p style={{ fontSize:11, color:"var(--text-dim)", textAlign:"center", marginTop:8 }}>
              You will be redirected to Flutterwave's secure payment page to complete payment via card, bank transfer, or USSD.
            </p>
          </div>
        )}

        {/* ── PROCESSING ── */}
        {step === "processing" && (
          <div className="card form-card anim-up" style={{ textAlign:"center" }}>
            <div className="processing-anim">
              <RefreshCw size={36} className="spin-icon" color="var(--green)" />
            </div>
            <h3 style={{ fontFamily:"var(--font-head)", fontSize:18, fontWeight:700, margin:"16px 0 8px" }}>
              Waiting for Payment
            </h3>
            <p style={{ fontSize:14, color:"var(--text-muted)", marginBottom:8 }}>
              Complete your payment of <strong style={{color:"var(--green-light)"}}>₦{Number(amount).toLocaleString()}</strong> in the browser tab that just opened.
            </p>
            <p style={{ fontSize:12, color:"var(--text-dim)", marginBottom:24 }}>
              Your wallet will be credited automatically once payment is confirmed. This page is checking every 5 seconds.
            </p>

            <div className="fund-steps">
              {[
                "Complete payment in the Flutterwave tab",
                "Payment is verified automatically",
                "Wallet is credited instantly",
              ].map((s, i) => (
                <div key={i} className="fund-step-item">
                  <div className="fund-step-num">{i+1}</div>
                  <span>{s}</span>
                </div>
              ))}
            </div>

            {error && <p className="msg-error" style={{marginBottom:12}}>{error}</p>}

            <div style={{ display:"flex", gap:10, marginTop:16 }}>
              <button className="btn btn-outline" style={{ flex:1 }} onClick={reset}>
                Cancel
              </button>
              <button className="btn btn-primary" style={{ flex:2 }}
                onClick={handleVerifyManually} disabled={loading}>
                {loading
                  ? <><RefreshCw size={14} className="spin-icon" /> Checking…</>
                  : "I've Paid — Check Now"}
              </button>
            </div>
          </div>
        )}

        {/* ── SUCCESS ── */}
        {step === "success" && (
          <div className="card form-card anim-up" style={{ textAlign:"center" }}>
            <CheckCircle size={52} color="var(--green)" style={{ margin:"0 auto 16px" }} />
            <h3 style={{ fontFamily:"var(--font-head)", fontSize:20, fontWeight:800, marginBottom:8 }}>
              Wallet Funded!
            </h3>
            <p style={{ fontSize:14, color:"var(--text-muted)", marginBottom:8 }}>
              ₦{Number(amount).toLocaleString()} has been added to your Monexa wallet.
            </p>
            <p style={{ fontFamily:"var(--font-head)", fontSize:28, fontWeight:800, color:"var(--green-light)", margin:"16px 0 24px" }}>
              ₦{wallet ? Number(wallet.balance).toLocaleString() : "—"}
            </p>
            <p style={{ fontSize:12, color:"var(--text-dim)", marginBottom:20 }}>New wallet balance</p>
            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-outline" style={{ flex:1 }} onClick={reset}>
                Fund Again
              </button>
              <button className="btn btn-primary" style={{ flex:2 }}
                onClick={() => window.location.hash = "/transfer"}>
                Send Money
              </button>
            </div>
          </div>
        )}

        {/* Right info panel */}
        <div className="card side-info">
          <h3 className="card-section-title">Payment Methods</h3>
          <div className="payment-methods">
            {[
              { icon:"🏦", label:"Bank Transfer",  desc:"Transfer directly from any Nigerian bank" },
              { icon:"💳", label:"Debit Card",     desc:"Visa, Mastercard, Verve accepted" },
              { icon:"📱", label:"USSD",           desc:"Pay with any bank's USSD code" },
              { icon:"🏧", label:"Bank Account",   desc:"Direct debit from your account" },
            ].map(m => (
              <div key={m.label} className="payment-method-item">
                <span className="pm-icon">{m.icon}</span>
                <div>
                  <p className="pm-label">{m.label}</p>
                  <p className="pm-desc">{m.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="divider" />
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {[
              ["Minimum",   "₦100"],
              ["Maximum",   "₦5,000,000"],
              ["Processing","Instant"],
              ["Fee",       "None from Monexa"],
            ].map(([k,v]) => (
              <div key={k} className="rate-info">
                <span className="rate-info-label">{k}</span>
                <span className="rate-info-val">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
