import React, { useState, useEffect } from "react";
import api from "../api";
import { CheckCircle, RefreshCw, Eye, EyeOff } from "lucide-react";
import "./FormPage.css";

export default function Bills() {
  const [services, setServices]       = useState([]);
  const [selService, setSelService]   = useState(null);
  const [selProvider, setSelProvider] = useState("");
  const [accountId, setAccountId]     = useState("");
  const [amount, setAmount]           = useState("");
  const [variationCode, setVariation] = useState("");
  const [variations, setVariations]   = useState([]);
  const [pin, setPin]                 = useState("");
  const [showPin, setShowPin]         = useState(false);
  const [loading, setLoading]         = useState(false);
  const [loadingVars, setLoadingVars] = useState(false);
  const [result, setResult]           = useState(null);
  const [error, setError]             = useState("");
  const [wallet, setWallet]           = useState(null);

  // Load services and wallet balance on mount
  useEffect(() => {
    api.get("/api/bills/services")
      .then(r => {
        setServices(r.data.services);
        setSelService(r.data.services[0]);
      })
      .catch(() => setError("Could not load services. Make sure server is running."));

    api.get("/api/user/wallet")
      .then(r => setWallet(r.data.wallet))
      .catch(() => {});
  }, []);

  const resetForm = () => {
    setSelProvider(""); setAccountId(""); setAmount("");
    setVariation(""); setVariations([]); setResult(null);
    setError(""); setPin("");
  };

  const selectService = (svc) => { setSelService(svc); resetForm(); };

  // Load data bundle variations when provider is selected for data service
  const selectProvider = async (provider) => {
    setSelProvider(provider);
    setVariation(""); setVariations([]);

    if (selService?.id === "data" || selService?.id === "cable") {
      setLoadingVars(true);
      try {
        const serviceMap = {
          MTN: "mtn-data", GLO: "glo-data", AIRTEL: "airtel-data",
          "9MOBILE": "etisalat-data", DSTV: "dstv", GOTV: "gotv", STARTIMES: "startimes"
        };
        const serviceID = serviceMap[provider.toUpperCase()] || provider.toLowerCase();
        const { data } = await api.get(`/api/bills/variations?serviceID=${serviceID}`);
        setVariations(data.variations || []);
      } catch {
        setVariations([]);
      }
      setLoadingVars(false);
    }
  };

  const pay = async () => {
    setError(""); setResult(null);
    if (!selProvider)  { setError("Please select a provider."); return; }
    if (!accountId)    { setError("Please enter account/phone number."); return; }
    if (!amount)       { setError("Please enter an amount."); return; }
    if (!pin)          { setError("Please enter your transaction PIN."); return; }
    if ((selService?.id === "data" || selService?.id === "cable") && !variationCode)
      { setError("Please select a plan/package."); return; }

    setLoading(true);
    try {
      const { data } = await api.post("/api/bills/pay", {
        serviceType:   selService.id,
        provider:      selProvider,
        accountId,
        amount:        parseFloat(amount),
        variationCode: variationCode || undefined,
        pin,
      });
      setResult(data);
    } catch (e) {
      setError(e.response?.data?.message || "Payment failed. Please try again.");
    }
    setLoading(false);
  };

  // ── Success screen ──
  if (result) return (
    <div className="formpage anim-up">
      <div className="page-head"><h1 className="page-title">Pay Bills</h1></div>
      <div style={{ maxWidth: 480 }}>
        <div className="card" style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <div className="result-header">
            <CheckCircle size={28} color="var(--green)" />
            <div>
              <p className="result-title">Payment Successful!</p>
              <p className="result-sub">{result.message}</p>
            </div>
          </div>
          <div className="divider" />
          <div className="result-rows">
            <div className="result-row">
              <span className="result-key">Reference</span>
              <span className="result-val">{result.reference}</span>
            </div>
            {result.token && (
              <div className="result-row">
                <span className="result-key">Token / PIN</span>
                <span className="result-val" style={{ color:"var(--gold-light)", fontWeight:700 }}>
                  {result.token}
                </span>
              </div>
            )}
          </div>
          <button className="btn btn-outline btn-full"
            onClick={() => { setResult(null); resetForm(); }}>
            Pay Another Bill
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="formpage anim-up">
      <div className="page-head">
        <h1 className="page-title">Pay Bills</h1>
        <p className="page-sub">Airtime, data, electricity, cable TV — all in one place.</p>
      </div>

      {/* Wallet balance */}
      {wallet && (
        <div className="wallet-banner">
          <span>Wallet Balance</span>
          <strong>₦{Number(wallet.balance).toLocaleString()}</strong>
        </div>
      )}

      <div style={{ maxWidth: 560 }}>
        <div className="card form-card">

          {/* Service selector */}
          <div className="field">
            <label className="label">Select Service</label>
            <div className="service-grid">
              {services.map(s => (
                <button key={s.id}
                  className={`service-btn ${selService?.id === s.id ? "active" : ""}`}
                  onClick={() => selectService(s)}>
                  <span className="svc-icon">{s.icon}</span>
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          {selService && (<>

            {/* Provider selector */}
            <div className="field">
              <label className="label">Select Provider</label>
              <div className="provider-grid">
                {selService.providers.map(p => (
                  <button key={p}
                    className={`provider-btn ${selProvider === p ? "active" : ""}`}
                    onClick={() => selectProvider(p)}>
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Data/cable variations */}
            {(selService.id === "data" || selService.id === "cable") && selProvider && (
              <div className="field">
                <label className="label">
                  {selService.id === "cable" ? "Select Package" : "Select Data Plan"}
                </label>
                {loadingVars
                  ? <p style={{ fontSize:13, color:"var(--text-muted)" }}>Loading plans…</p>
                  : variations.length > 0
                    ? <select className="input" value={variationCode}
                        onChange={e => {
                          setVariation(e.target.value);
                          // Auto-fill amount from selected plan
                          const v = variations.find(x => x.variation_code === e.target.value);
                          if (v?.variation_amount) setAmount(String(v.variation_amount));
                        }}>
                        <option value="">-- Select a plan --</option>
                        {variations.map(v => (
                          <option key={v.variation_code} value={v.variation_code}>
                            {v.name} — ₦{Number(v.variation_amount).toLocaleString()}
                          </option>
                        ))}
                      </select>
                    : <p style={{ fontSize:13, color:"var(--text-muted)" }}>
                        Enter amount manually below.
                      </p>
                }
              </div>
            )}

            {/* Account / phone / meter */}
            <div className="field">
              <label className="label">
                {selService.id === "airtime" || selService.id === "data" ? "Phone Number"
                  : selService.id === "electricity" ? "Meter Number"
                  : selService.id === "cable" ? "Smart Card / IUC Number"
                  : "Account ID"}
              </label>
              <input className="input"
                placeholder={
                  selService.id === "airtime" || selService.id === "data"
                    ? "e.g. 08012345678"
                    : selService.id === "electricity" ? "e.g. 45012345678"
                    : "Enter account number"
                }
                value={accountId}
                onChange={e => setAccountId(e.target.value)} />
            </div>

            {/* Meter type for electricity */}
            {selService.id === "electricity" && (
              <div className="field">
                <label className="label">Meter Type</label>
                <select className="input" value={variationCode}
                  onChange={e => setVariation(e.target.value)}>
                  <option value="prepaid">Prepaid</option>
                  <option value="postpaid">Postpaid</option>
                </select>
              </div>
            )}

            {/* Amount */}
            <div className="field">
              <label className="label">Amount (₦)</label>
              <input className="input" type="number"
                placeholder="e.g. 500"
                value={amount}
                onChange={e => setAmount(e.target.value)} />
            </div>

            {/* Transaction PIN */}
            <div className="field">
              <label className="label">Transaction PIN</label>
              <div className="input-wrap">
                <input className="input"
                  type={showPin ? "text" : "password"}
                  placeholder="Enter your 4–6 digit PIN"
                  maxLength={6}
                  value={pin}
                  onChange={e => setPin(e.target.value)}
                  style={{ paddingRight: 44, letterSpacing: "0.3em" }} />
                <button type="button" className="eye-btn"
                  onClick={() => setShowPin(!showPin)}>
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p style={{ fontSize:11, color:"var(--text-dim)", marginTop:4 }}>
                Don't have a PIN? Go to Profile → Set PIN first.
              </p>
            </div>

            {error && <p className="msg-error">{error}</p>}

            <button className="btn btn-gold btn-full btn-lg"
              onClick={pay} disabled={loading}>
              {loading
                ? <><RefreshCw size={16} className="spin-icon" /> Processing…</>
                : `Pay ₦${amount ? Number(amount).toLocaleString() : "0"}`}
            </button>
          </>)}
        </div>
      </div>
    </div>
  );
}
