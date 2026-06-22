import React, { useState, useEffect } from "react";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { CheckCircle, RefreshCw, Eye, EyeOff, User, Wallet, Shield, Key } from "lucide-react";
import "./Profile.css";

export default function Profile() {
  const { user } = useAuth();
  const navigate                   = useNavigate();
  const [wallet, setWallet]       = useState(null);
  const [activeTab, setActiveTab] = useState("overview");

  // Set PIN form
  const [pinForm, setPinForm]       = useState({ pin:"", confirmPin:"", password:"" });
  const [showPin, setShowPin]       = useState(false);
  const [pinLoading, setPinLoading] = useState(false);
  const [pinSuccess, setPinSuccess] = useState("");
  const [pinError, setPinError]     = useState("");

  // Change password form
  const [pwForm, setPwForm]       = useState({ currentPassword:"", newPassword:"", confirmPassword:"" });
  const [pwLoading, setPwLoading] = useState(false);
  const [pwSuccess, setPwSuccess] = useState("");
  const [pwError, setPwError]     = useState("");

  useEffect(() => {
    api.get("/api/user/wallet")
      .then(r => setWallet(r.data.wallet))
      .catch(() => {});
  }, []);

  const handleSetPin = async () => {
    setPinError(""); setPinSuccess("");
    if (!pinForm.pin)                        { setPinError("Enter a PIN."); return; }
    if (!/^\d{4,6}$/.test(pinForm.pin))      { setPinError("PIN must be 4–6 digits only."); return; }
    if (pinForm.pin !== pinForm.confirmPin)   { setPinError("PINs do not match."); return; }
    if (!pinForm.password)                    { setPinError("Enter your account password to confirm."); return; }
    setPinLoading(true);
    try {
      await api.post("/api/user/set-pin", { pin: pinForm.pin, password: pinForm.password });
      setPinSuccess("Transaction PIN set successfully! You can now use it for payments.");
      setPinForm({ pin:"", confirmPin:"", password:"" });
    } catch (e) {
      setPinError(e.response?.data?.message || "Failed to set PIN. Check your password.");
    }
    setPinLoading(false);
  };

  const handleChangePassword = async () => {
    setPwError(""); setPwSuccess("");
    if (!pwForm.currentPassword)                      { setPwError("Enter your current password."); return; }
    if (pwForm.newPassword.length < 8)                { setPwError("New password must be at least 8 characters."); return; }
    if (pwForm.newPassword !== pwForm.confirmPassword) { setPwError("Passwords do not match."); return; }
    setPwLoading(true);
    try {
      await api.post("/api/user/change-password", {
        currentPassword: pwForm.currentPassword,
        newPassword:     pwForm.newPassword,
      });
      setPwSuccess("Password changed successfully!");
      setPwForm({ currentPassword:"", newPassword:"", confirmPassword:"" });
    } catch (e) {
      setPwError(e.response?.data?.message || "Failed to change password.");
    }
    setPwLoading(false);
  };

  const TABS = [
    { id:"overview", label:"Overview",  Icon:User   },
    { id:"pin",      label:"Set PIN",   Icon:Key    },
    { id:"security", label:"Security",  Icon:Shield },
  ];

  return (
    <div className="profile-page anim-up">
      <div className="page-head">
        <h1 className="page-title">My Profile</h1>
        <p className="page-sub">Manage your account settings and security</p>
      </div>

      <div className="profile-tabs">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={`profile-tab ${activeTab===id?"active":""}`}
            onClick={() => setActiveTab(id)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {/* ── Overview ── */}
      {activeTab === "overview" && (
        <div className="profile-grid">
          <div className="card profile-info-card">
            <div className="profile-avatar">{user?.fullName?.charAt(0).toUpperCase()}</div>
            <h2 className="profile-name">{user?.fullName}</h2>
            <p className="profile-email">{user?.email}</p>
            <div className="profile-badges">
              <span className={`badge ${user?.isVerified?"badge-green":"badge-red"}`}>
                {user?.isVerified?"✓ Email Verified":"✗ Not Verified"}
              </span>
            </div>
          </div>

          <div className="card">
            <h3 className="card-section-title"><Wallet size={16} /> Wallet Balance</h3>
            <p className="wallet-big-balance">
              ₦{wallet ? Number(wallet.balance).toLocaleString() : "—"}
            </p>
            <p style={{ fontSize:12, color:"var(--text-dim)", marginTop:4 }}>
              Available for transfers and bill payments
            </p>
            <button className="btn btn-primary" style={{marginTop:12}} onClick={() => navigate("/fund-wallet")}>
              💰 Fund Wallet
            </button>
            {wallet?.locked > 0 && (
              <p style={{ fontSize:12, color:"var(--gold)", marginTop:6 }}>
                ₦{Number(wallet.locked).toLocaleString()} locked in pending transactions
              </p>
            )}
          </div>

          <div className="card profile-details-card">
            <h3 className="card-section-title">Account Details</h3>
            <div className="result-rows">
              {[
                ["Full Name",      user?.fullName],
                ["Email",          user?.email],
                ["Member Since",   user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("en-NG",{year:"numeric",month:"long",day:"numeric"})
                  : "—"],
                ["Account Status", user?.isVerified ? "Verified" : "Pending Verification"],
              ].map(([k,v]) => (
                <div key={k} className="result-row">
                  <span className="result-key">{k}</span>
                  <span className="result-val">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Set PIN ── */}
      {activeTab === "pin" && (
        <div style={{ maxWidth:480 }}>
          <div className="card form-card">
            <div className="pin-header">
              <div className="pin-icon"><Key size={22} /></div>
              <div>
                <h3 className="card-section-title" style={{ marginBottom:2 }}>Transaction PIN</h3>
                <p style={{ fontSize:13, color:"var(--text-muted)" }}>Required for transfers and bill payments</p>
              </div>
            </div>
            <div className="divider" />
            <div className="field">
              <label className="label">New PIN (4–6 digits)</label>
              <div className="input-wrap">
                <input className="input" type={showPin?"text":"password"} placeholder="e.g. 1234"
                  maxLength={6} value={pinForm.pin}
                  onChange={e => setPinForm(f => ({ ...f, pin:e.target.value.replace(/\D/g,"") }))}
                  style={{ letterSpacing:"0.3em", fontSize:20, paddingRight:44 }} />
                <button type="button" className="eye-btn" onClick={() => setShowPin(s=>!s)}>
                  {showPin ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              </div>
            </div>
            <div className="field">
              <label className="label">Confirm PIN</label>
              <input className="input" type="password" placeholder="Repeat your PIN"
                maxLength={6} value={pinForm.confirmPin}
                onChange={e => setPinForm(f => ({ ...f, confirmPin:e.target.value.replace(/\D/g,"") }))}
                style={{ letterSpacing:"0.3em", fontSize:20 }} />
            </div>
            <div className="field">
              <label className="label">Account Password (to confirm)</label>
              <input className="input" type="password" placeholder="Your login password"
                value={pinForm.password}
                onChange={e => setPinForm(f => ({ ...f, password:e.target.value }))} />
            </div>
            {pinError   && <p className="msg-error">{pinError}</p>}
            {pinSuccess  && <div className="msg-success" style={{ display:"flex",gap:8,alignItems:"center" }}><CheckCircle size={16}/>{pinSuccess}</div>}
            <button className="btn btn-primary btn-full btn-lg" onClick={handleSetPin} disabled={pinLoading}>
              {pinLoading ? <><RefreshCw size={16} className="spin-icon"/>Setting PIN…</> : <><Key size={16}/>Set Transaction PIN</>}
            </button>
            <div className="pin-tips">
              <p>💡 Tips for a secure PIN:</p>
              <ul>
                <li>Don't use obvious sequences like 1234 or 0000</li>
                <li>Never share your PIN with anyone including Monexa staff</li>
                <li>You can update your PIN anytime here</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* ── Security ── */}
      {activeTab === "security" && (
        <div style={{ maxWidth:480 }}>
          <div className="card form-card">
            <h3 className="card-section-title"><Shield size={16}/> Change Password</h3>
            <div className="field">
              <label className="label">Current Password</label>
              <input className="input" type="password" placeholder="Your current password"
                value={pwForm.currentPassword}
                onChange={e => setPwForm(f => ({ ...f, currentPassword:e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">New Password</label>
              <input className="input" type="password" placeholder="Min. 8 characters"
                value={pwForm.newPassword}
                onChange={e => setPwForm(f => ({ ...f, newPassword:e.target.value }))} />
            </div>
            <div className="field">
              <label className="label">Confirm New Password</label>
              <input className="input" type="password" placeholder="Repeat new password"
                value={pwForm.confirmPassword}
                onChange={e => setPwForm(f => ({ ...f, confirmPassword:e.target.value }))} />
            </div>
            {pwError   && <p className="msg-error">{pwError}</p>}
            {pwSuccess  && <div className="msg-success" style={{ display:"flex",gap:8,alignItems:"center" }}><CheckCircle size={16}/>{pwSuccess}</div>}
            <button className="btn btn-primary btn-full btn-lg" onClick={handleChangePassword} disabled={pwLoading}>
              {pwLoading ? <><RefreshCw size={16} className="spin-icon"/>Updating…</> : "Update Password"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
