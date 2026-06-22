import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Zap, Eye, EyeOff, RefreshCw, CheckCircle } from "lucide-react";
import api from "../../api";
import "./Auth.css";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm]     = useState({ email: params.get("email") || "", otp: "", newPassword: "", confirmPassword: "" });
  const [show, setShow]     = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr]       = useState("");
  const [done, setDone]     = useState(false);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handle = async (e) => {
    e.preventDefault();
    setErr("");
    if (form.newPassword.length < 8) { setErr("Password must be at least 8 characters."); return; }
    if (form.newPassword !== form.confirmPassword) { setErr("Passwords do not match."); return; }
    setLoading(true);
    try {
      await api.post("/api/auth/reset-password", {
        email:       form.email,
        otp:         form.otp,
        newPassword: form.newPassword,
      });
      setDone(true);
      setTimeout(() => navigate("/login"), 3000);
    } catch (error) {
      setErr(error.response?.data?.message || "Reset failed. Check your code and try again.");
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

        {done ? (
          <div style={{ textAlign: "center" }}>
            <CheckCircle size={48} color="var(--green)" style={{ margin: "0 auto 16px" }} />
            <h1 className="auth-title">Password Reset!</h1>
            <p className="auth-sub">Your password has been updated. Redirecting to login…</p>
          </div>
        ) : (
          <>
            <h1 className="auth-title">Reset Password</h1>
            <p className="auth-sub">Enter the code from your email and your new password</p>
            <form className="auth-form" onSubmit={handle}>
              <div className="field">
                <label className="label">Email Address</label>
                <input className="input" type="email" placeholder="you@email.com"
                  value={form.email} onChange={set("email")} required />
              </div>
              <div className="field">
                <label className="label">Reset Code</label>
                <input className="input" placeholder="6-digit code from email"
                  maxLength={6} value={form.otp} onChange={set("otp")}
                  style={{ textAlign: "center", fontSize: 22, letterSpacing: "0.3em", fontWeight: 700 }} />
              </div>
              <div className="field">
                <label className="label">New Password</label>
                <div className="input-wrap">
                  <input className="input" type={show ? "text" : "password"}
                    placeholder="Min. 8 characters"
                    value={form.newPassword} onChange={set("newPassword")}
                    style={{ paddingRight: 44 }} required minLength={8} />
                  <button type="button" className="eye-btn" onClick={() => setShow(s => !s)}>
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div className="field">
                <label className="label">Confirm New Password</label>
                <input className="input" type="password" placeholder="Repeat new password"
                  value={form.confirmPassword} onChange={set("confirmPassword")} required />
              </div>
              {err && <p className="msg-error">{err}</p>}
              <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
                {loading ? <><RefreshCw size={16} className="spin-icon" /> Resetting…</> : "Reset Password"}
              </button>
            </form>
          </>
        )}

        <p className="auth-switch" style={{ marginTop: 20 }}>
          <Link to="/login" className="auth-link">Back to Sign In</Link>
        </p>
      </div>
    </div>
  );
}
