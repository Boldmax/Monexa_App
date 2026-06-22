import React, { useState, useEffect } from "react";
import api from "../api";
import { Send, CheckCircle, RefreshCw, Eye, EyeOff, Search, Plus, ChevronRight, Trash2, X } from "lucide-react";
import "./FormPage.css";
import "./Transfer.css";

const STEPS = { SELECT: "select", AMOUNT: "amount", CONFIRM: "confirm", DONE: "done" };

export default function Transfer() {
  const [step, setStep]             = useState(STEPS.SELECT);
  const [banks, setBanks]           = useState([]);
  const [savedBanks, setSavedBanks] = useState([]);
  const [wallet, setWallet]         = useState(null);
  const [searchQuery, setSearch]    = useState("");
  const [showAddNew, setShowAddNew] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null); // id of account pending delete

  // New bank form
  const [newBank, setNewBank]           = useState({ accountNumber: "", bankCode: "", bankName: "" });
  const [verifying, setVerifying]       = useState(false);
  const [verifiedName, setVerifiedName] = useState("");
  const [verifyError, setVerifyError]   = useState("");
  const [deleting, setDeleting]         = useState(false);

  // Selected account + amount + PIN
  const [selectedBank, setSelectedBank] = useState(null);
  const [amount, setAmount]     = useState("");
  const [narration, setNarration] = useState("");
  const [pin, setPin]           = useState("");
  const [showPin, setShowPin]   = useState(false);

  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [result, setResult]     = useState(null);

  useEffect(() => {
    Promise.all([
      api.get("/api/transfer/banks"),
      api.get("/api/transfer/saved-banks"),
      api.get("/api/user/wallet"),
    ]).then(([banksRes, savedRes, walletRes]) => {
      setBanks(banksRes.data.banks || []);
      setSavedBanks(savedRes.data.accounts || []);
      setWallet(walletRes.data.wallet);
    }).catch(() => {});
  }, []);

  // Auto-verify when 10 digits + bank code are present
  useEffect(() => {
    if (newBank.accountNumber.length === 10 && newBank.bankCode) {
      handleVerifyAccount();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newBank.accountNumber, newBank.bankCode]);

  const handleVerifyAccount = async () => {
    setVerifying(true); setVerifyError(""); setVerifiedName("");
    try {
      const { data } = await api.post("/api/transfer/verify-account", {
        accountNumber: newBank.accountNumber,
        bankCode:      newBank.bankCode,
      });
      setVerifiedName(data.account.accountName);
    } catch (e) {
      setVerifyError(e.response?.data?.message || "Account not found. Check number and bank.");
    }
    setVerifying(false);
  };

  const handleSaveAndSelect = async () => {
    if (!verifiedName) { setVerifyError("Verify the account first."); return; }
    setLoading(true);
    try {
      const { data } = await api.post("/api/transfer/save-bank", {
        bankName:      newBank.bankName,
        bankCode:      newBank.bankCode,
        accountNumber: newBank.accountNumber,
        accountName:   verifiedName,
      });
      const saved = data.account;
      // Avoid duplicates in list
      setSavedBanks(prev => {
        const exists = prev.find(b => b.id === saved.id);
        return exists ? prev : [...prev, saved];
      });
      setSelectedBank(saved);
      setShowAddNew(false);
      setNewBank({ accountNumber: "", bankCode: "", bankName: "" });
      setVerifiedName("");
      setSearch("");
      setStep(STEPS.AMOUNT);
    } catch (e) {
      const existing = savedBanks.find(b => b.account_number === newBank.accountNumber);
      if (existing) { setSelectedBank(existing); setStep(STEPS.AMOUNT); }
      else setVerifyError(e.response?.data?.message || "Could not save account.");
    }
    setLoading(false);
  };

  const handleDelete = async (id) => {
    setDeleting(true);
    try {
      await api.delete(`/api/transfer/bank/${id}`);
      setSavedBanks(prev => prev.filter(b => b.id !== id));
      setDeleteConfirm(null);
    } catch (e) {
      alert(e.response?.data?.message || "Could not remove account.");
    }
    setDeleting(false);
  };

  const handleSend = async () => {
    setError("");
    if (!amount || parseFloat(amount) < 100) { setError("Minimum transfer is ₦100."); return; }
    if (!pin) { setError("Enter your transaction PIN."); return; }
    setLoading(true);
    try {
      const { data } = await api.post("/api/transfer/send", {
        bankAccountId: selectedBank.id,
        amount:        parseFloat(amount),
        pin,
        narration:     narration || "Monexa Transfer",
      });
      setResult(data);
      setStep(STEPS.DONE);
    } catch (e) {
      setError(e.response?.data?.message || "Transfer failed. Please try again.");
    }
    setLoading(false);
  };

  const reset = () => {
    setStep(STEPS.SELECT); setSelectedBank(null);
    setAmount(""); setNarration(""); setPin("");
    setError(""); setResult(null);
  };

  const filteredBanks = banks.filter(b =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // ── Success screen ──
  if (step === STEPS.DONE && result) return (
    <div className="formpage anim-up">
      <div className="page-head"><h1 className="page-title">Transfer Money</h1></div>
      <div style={{ maxWidth: 480 }}>
        <div className="card" style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <div className="result-header">
            <CheckCircle size={28} color="var(--green)" />
            <div>
              <p className="result-title">Transfer Initiated!</p>
              <p className="result-sub">Funds arrive in 1–3 minutes.</p>
            </div>
          </div>
          <div className="divider" />
          <div className="result-rows">
            {[
              ["To",        selectedBank?.account_name],
              ["Bank",      selectedBank?.bank_name],
              ["Account",   selectedBank?.account_number],
              ["Amount",    `₦${Number(amount).toLocaleString()}`],
              ["Reference", result.reference],
            ].map(([k, v]) => (
              <div key={k} className="result-row">
                <span className="result-key">{k}</span>
                <span className="result-val">{v}</span>
              </div>
            ))}
          </div>
          <button className="btn btn-outline btn-full" onClick={reset}>New Transfer</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="formpage anim-up">
      <div className="page-head">
        <h1 className="page-title">Transfer Money</h1>
        <p className="page-sub">Send naira to any Nigerian bank account instantly.</p>
      </div>

      {/* Wallet balance */}
      {wallet && (
        <div className="wallet-banner">
          <span>Available Balance</span>
          <strong>₦{Number(wallet.balance).toLocaleString()}</strong>
        </div>
      )}

      {/* Steps indicator */}
      <div className="steps-bar" style={{ marginBottom: 24 }}>
        {["Select Account", "Enter Amount", "Confirm & Send"].map((s, i) => {
          const stepOrder = [STEPS.SELECT, STEPS.AMOUNT, STEPS.CONFIRM];
          const cur = stepOrder.indexOf(step);
          return (
            <div key={s} className={`step-item ${i < cur ? "active" : ""} ${i === cur ? "current" : ""}`}>
              <div className="step-dot">{i + 1}</div>
              <span>{s}</span>
            </div>
          );
        })}
      </div>

      <div style={{ maxWidth: 560 }}>

        {/* ── STEP 1: Select beneficiary ── */}
        {step === STEPS.SELECT && (
          <div className="card form-card">
            <h3 className="card-section-title">Select Beneficiary</h3>

            {/* Saved banks with delete option */}
            {savedBanks.length > 0 && !showAddNew && (
              <div className="field">
                <label className="label">Saved Accounts ({savedBanks.length}/5)</label>
                <div className="saved-banks-list">
                  {savedBanks.map(b => (
                    <div key={b.id} className="saved-bank-row">
                      {/* Delete confirm overlay */}
                      {deleteConfirm === b.id ? (
                        <div className="delete-confirm">
                          <p>Remove <strong>{b.account_name}</strong>?</p>
                          <div style={{ display:"flex", gap:8, marginTop:8 }}>
                            <button className="btn btn-outline" style={{ flex:1, fontSize:12, padding:"7px 10px" }}
                              onClick={() => setDeleteConfirm(null)} disabled={deleting}>
                              Cancel
                            </button>
                            <button className="btn" style={{ flex:1, fontSize:12, padding:"7px 10px", background:"rgba(239,68,68,0.15)", color:"#f87171", border:"1px solid rgba(239,68,68,0.3)" }}
                              onClick={() => handleDelete(b.id)} disabled={deleting}>
                              {deleting ? <RefreshCw size={12} className="spin-icon" /> : <><Trash2 size={12} /> Remove</>}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <button className="saved-bank-item"
                            onClick={() => { setSelectedBank(b); setStep(STEPS.AMOUNT); }}>
                            <div className="saved-bank-avatar">{b.account_name?.charAt(0)}</div>
                            <div className="saved-bank-info">
                              <p className="saved-bank-name">{b.account_name}</p>
                              <p className="saved-bank-sub">{b.bank_name} • {b.account_number}</p>
                            </div>
                            <ChevronRight size={16} color="var(--text-dim)" />
                          </button>
                          <button className="delete-btn"
                            onClick={(e) => { e.stopPropagation(); setDeleteConfirm(b.id); }}
                            title="Remove account">
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Add new account form */}
            {!showAddNew
              ? (
                <button className="btn btn-outline btn-full"
                  onClick={() => setShowAddNew(true)}>
                  <Plus size={15} /> Add New Account
                </button>
              ) : (
                <div className="add-bank-form">
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                    <label className="label" style={{ marginBottom:0 }}>Select Bank</label>
                    <button style={{ background:"none", border:"none", color:"var(--text-dim)", cursor:"pointer" }}
                      onClick={() => { setShowAddNew(false); setSearch(""); setNewBank({ accountNumber:"", bankCode:"", bankName:"" }); setVerifiedName(""); setVerifyError(""); }}>
                      <X size={16} />
                    </button>
                  </div>
                  <div className="bank-search-wrap">
                    <Search size={14} className="bank-search-icon" />
                    <input className="input" style={{ paddingLeft: 36 }}
                      placeholder="Search bank name…"
                      value={searchQuery}
                      onChange={e => setSearch(e.target.value)} />
                  </div>
                  {searchQuery && (
                    <div className="bank-dropdown">
                      {filteredBanks.slice(0, 8).map(b => (
                        <button key={b.code} className="bank-dropdown-item"
                          onClick={() => {
                            setNewBank(f => ({ ...f, bankCode: b.code, bankName: b.name }));
                            setSearch(b.name);
                          }}>
                          {b.name}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="field" style={{ marginTop: 12 }}>
                    <label className="label">Account Number</label>
                    <input className="input" placeholder="10-digit account number"
                      maxLength={10} value={newBank.accountNumber}
                      onChange={e => setNewBank(f => ({ ...f, accountNumber: e.target.value.replace(/\D/g,"") }))} />
                  </div>

                  {verifying && <p style={{ fontSize:13, color:"var(--text-muted)" }}>Verifying account…</p>}
                  {verifiedName && (
                    <div className="msg-success" style={{ display:"flex", gap:8, alignItems:"center" }}>
                      <CheckCircle size={14} /> {verifiedName}
                    </div>
                  )}
                  {verifyError && <p className="msg-error">{verifyError}</p>}

                  <div style={{ display:"flex", gap:10, marginTop:8 }}>
                    <button className="btn btn-outline" style={{ flex:1 }}
                      onClick={() => { setShowAddNew(false); setSearch(""); setNewBank({ accountNumber:"", bankCode:"", bankName:"" }); setVerifiedName(""); setVerifyError(""); }}>
                      Cancel
                    </button>
                    <button className="btn btn-primary" style={{ flex:2 }}
                      onClick={handleSaveAndSelect} disabled={!verifiedName || loading}>
                      {loading ? <><RefreshCw size={14} className="spin-icon" /> Saving…</> : "Use This Account"}
                    </button>
                  </div>
                </div>
              )
            }
          </div>
        )}

        {/* ── STEP 2: Amount ── */}
        {step === STEPS.AMOUNT && selectedBank && (
          <div className="card form-card anim-up">
            <div className="selected-bank-banner">
              <div className="saved-bank-avatar lg">{selectedBank.account_name?.charAt(0)}</div>
              <div>
                <p className="saved-bank-name">{selectedBank.account_name}</p>
                <p className="saved-bank-sub">{selectedBank.bank_name} • {selectedBank.account_number}</p>
              </div>
            </div>
            <div className="divider" />

            <div className="field">
              <label className="label">Amount (₦)</label>
              <input className="input" type="number" min="100"
                placeholder="Minimum ₦100"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                style={{ fontSize: 20, fontWeight: 700 }} />
              {wallet && amount && parseFloat(amount) > parseFloat(wallet.balance) && (
                <p style={{ fontSize:12, color:"#f87171", marginTop:4 }}>⚠ Amount exceeds your wallet balance</p>
              )}
            </div>

            <div className="field">
              <label className="label">Narration (optional)</label>
              <input className="input" placeholder="What's this for?"
                value={narration} onChange={e => setNarration(e.target.value)} />
            </div>

            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-outline" style={{ flex:1 }} onClick={() => setStep(STEPS.SELECT)}>Back</button>
              <button className="btn btn-primary" style={{ flex:2 }}
                onClick={() => {
                  if (!amount || parseFloat(amount) < 100) { setError("Minimum is ₦100"); return; }
                  setError(""); setStep(STEPS.CONFIRM);
                }}>
                Continue <ChevronRight size={15} />
              </button>
            </div>
            {error && <p className="msg-error">{error}</p>}
          </div>
        )}

        {/* ── STEP 3: Confirm + PIN ── */}
        {step === STEPS.CONFIRM && selectedBank && (
          <div className="card form-card anim-up">
            <h3 className="card-section-title">Confirm Transfer</h3>
            <div className="result-rows">
              {[
                ["To",      selectedBank.account_name],
                ["Bank",    selectedBank.bank_name],
                ["Account", selectedBank.account_number],
                ["Amount",  `₦${Number(amount).toLocaleString()}`],
              ].map(([k, v]) => (
                <div key={k} className="result-row">
                  <span className="result-key">{k}</span>
                  <span className="result-val">{v}</span>
                </div>
              ))}
            </div>
            <div className="result-payout">
              <span>You Send</span>
              <span className="payout-val">₦{Number(amount).toLocaleString()}</span>
            </div>

            <div className="field" style={{ marginTop: 16 }}>
              <label className="label">Transaction PIN</label>
              <div className="input-wrap">
                <input className="input"
                  type={showPin ? "text" : "password"}
                  placeholder="Enter your PIN"
                  maxLength={6} value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g,""))}
                  style={{ paddingRight:44, letterSpacing:"0.3em", fontSize:20 }} />
                <button type="button" className="eye-btn" onClick={() => setShowPin(s => !s)}>
                  {showPin ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {error && <p className="msg-error">{error}</p>}

            <div style={{ display:"flex", gap:10 }}>
              <button className="btn btn-outline" style={{ flex:1 }}
                onClick={() => { setStep(STEPS.AMOUNT); setPin(""); setError(""); }}>
                Back
              </button>
              <button className="btn btn-primary" style={{ flex:2 }}
                onClick={handleSend} disabled={loading || !pin}>
                {loading
                  ? <><RefreshCw size={16} className="spin-icon" /> Sending…</>
                  : <><Send size={15} /> Send ₦{Number(amount).toLocaleString()}</>}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
