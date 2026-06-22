import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Zap, RefreshCw, ArrowLeft } from "lucide-react";
import api from "../../api";
import "./Auth.css";

export default function ForgotPassword() {
  const [email, setEmail]     = useState("");
  const [sent, setSent]       = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr]         = useState("");

  const handle = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      await api.post("/api/auth/forgot-password", { email });
      setSent(true);
    } catch (error) {
      setErr(error.response?.data?.message || "Request failed. Try again.");
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="logo-icon"><Zap size={18} /></div>
          <span className="logo-text">Monexa</span>
        </div>

        {!sent ? (
          <>
            <h1 className="auth-title">Forgot password?</h1>
            <p className="auth-sub">Enter your email and we'll send you a reset code</p>
            <form className="auth-form" onSubmit={handle}>
              <div className="field">
                <label className="label">Email Address</label>
                <input className="input" type="email" placeholder="you@email.com"
                  value={email} onChange={e => setEmail(e.target.value)} required />
              </div>
              {err && <p className="msg-error">{err}</p>}
              <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
                {loading ? <><RefreshCw size={16} className="spin-icon" /> Sending…</> : "Send Reset Code"}
              </button>
            </form>
          </>
        ) : (
          <div style={{ textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📧</div>
            <h1 className="auth-title">Check your email</h1>
            <p className="auth-sub" style={{ marginBottom: 24 }}>
              We sent a 6-digit reset code to <strong>{email}</strong>. Check your inbox and spam folder.
            </p>
            <Link to={`/reset-password?email=${encodeURIComponent(email)}`}
              className="btn btn-primary btn-full btn-lg"
              style={{ textDecoration: "none", display: "flex", justifyContent: "center" }}>
              Enter Reset Code
            </Link>
          </div>
        )}

        <p className="auth-switch" style={{ marginTop: 20 }}>
          <Link to="/login" className="auth-link" style={{ display:"flex", alignItems:"center", gap:6, justifyContent:"center" }}>
            <ArrowLeft size={14} /> Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
