import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Zap, Eye, EyeOff, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Auth.css";

export default function Login() {
  const { login }   = useAuth();
  const navigate    = useNavigate();
  const [form, setForm]     = useState({ email:"", password:"" });
  const [show, setShow]     = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr]       = useState("");

  const set = k => e => setForm(f => ({ ...f, [k]:e.target.value }));

  const handle = async (e) => {
    e.preventDefault();
    setErr(""); setLoading(true);
    try {
      await login(form.email, form.password);
      navigate("/");
    } catch (error) {
      setErr(error.response?.data?.message || "Login failed. Check your credentials.");
    }
    setLoading(false);
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <div className="logo-icon"><Zap size={18} /></div>
          <span className="logo-text">MONEXA</span>
        </div>
        <h1 className="auth-title">Welcome back</h1>
        <p className="auth-sub">Sign in to your account</p>

        <form className="auth-form" onSubmit={handle}>
          <div className="field">
            <label className="label">Email Address</label>
            <input className="input" type="email" placeholder="you@email.com"
              value={form.email} onChange={set("email")} required />
          </div>
          <div className="field">
            <label className="label">Password</label>
            <div className="input-wrap">
              <input className="input" type={show?"text":"password"} placeholder="Your password"
                value={form.password} onChange={set("password")} required
                style={{ paddingRight:44 }} />
              <button type="button" className="eye-btn" onClick={() => setShow(!show)}>
                {show ? <EyeOff size={16}/> : <Eye size={16}/>}
              </button>
            </div>
          </div>

          <div style={{ textAlign:"right", marginTop:-8 }}>
            <Link to="/forgot-password" className="auth-link" style={{ fontSize:13 }}>
              Forgot password?
            </Link>
          </div>

          {err && <p className="msg-error">{err}</p>}

          <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
            {loading ? <><RefreshCw size={16} className="spin-icon"/>Signing in…</> : "Sign In"}
          </button>
        </form>

        <p className="auth-switch">
          Don't have an account? <Link to="/register" className="auth-link">Sign up</Link>
        </p>
      </div>
    </div>
  );
}
