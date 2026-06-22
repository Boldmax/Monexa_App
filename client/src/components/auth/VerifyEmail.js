import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle, RefreshCw } from "lucide-react";
import api from "../../api";
import { useAuth } from "../../context/AuthContext";
import "./Auth.css";

export default function VerifyEmail() {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const handle = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      await api.post("/api/auth/verify-email", { otp });
      setUser(u => ({ ...u, isVerified: true }));
      localStorage.setItem("mgs_user", JSON.stringify({ ...user, isVerified: true }));
      navigate("/");
    } catch (error) {
      setErr(error.response?.data?.message || "Invalid code. Try again.");
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-card" style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>📧</div>
        <h1 className="auth-title">Verify your email</h1>
        <p className="auth-sub">We sent a 6-digit code to <strong>{user?.email}</strong></p>
        <form className="auth-form" onSubmit={handle} style={{ marginTop: 24 }}>
          <input className="input" placeholder="Enter 6-digit code" value={otp}
            onChange={e => setOtp(e.target.value)} maxLength={6} style={{ textAlign: "center", fontSize: 22, letterSpacing: "0.3em", fontWeight: 700 }} />
          {err && <p className="msg-error">{err}</p>}
          <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading || otp.length < 6}>
            {loading ? <><RefreshCw size={16} className="spin-icon" /> Verifying…</> : <><CheckCircle size={16} /> Verify Email</>}
          </button>
        </form>
      </div>
    </div>
  );
}
