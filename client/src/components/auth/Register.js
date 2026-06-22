import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Zap, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Auth.css";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handle = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      await register(form);
      navigate("/verify-email");
    } catch (error) {
      setErr(error.response?.data?.message || "Registration failed. Try again.");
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
        <h1 className="auth-title">Create account</h1>
        <p className="auth-sub">Join Nigeria's fastest fintech platform</p>

        <form className="auth-form" onSubmit={handle}>
          <div className="field">
            <label className="label">Full Name</label>
            <input className="input" placeholder="Your full name"
              value={form.fullName} onChange={set("fullName")} required minLength={2} />
          </div>
          <div className="field">
            <label className="label">Email Address</label>
            <input className="input" type="email" placeholder="you@email.com"
              value={form.email} onChange={set("email")} required />
          </div>
          <div className="field">
            <label className="label">Phone Number</label>
            <input className="input" type="tel" placeholder="08012345678"
              value={form.phone} onChange={set("phone")} required />
          </div>
          <div className="field">
            <label className="label">Password</label>
            <div className="input-wrap">
              <input className="input" type={show ? "text" : "password"} placeholder="Min. 8 characters"
                value={form.password} onChange={set("password")} required minLength={8} style={{ paddingRight: 44 }} />
              <button type="button" className="eye-btn" onClick={() => setShow(!show)}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {err && <p className="msg-error">{err}</p>}

          <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
            {loading ? <><RefreshCw size={16} className="spin-icon" /> Creating account…</> : "Create Account"}
          </button>
        </form>

        <p className="auth-terms">By signing up you agree to our <span className="auth-link">Terms</span> and <span className="auth-link">Privacy Policy</span>.</p>
        <p className="auth-switch">Already have an account? <Link to="/login" className="auth-link">Sign in</Link></p>
      </div>
    </div>
  );
}
