import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import { ArrowLeftRight, Send, Receipt, TrendingUp, ChevronRight, Zap, Shield, Clock } from "lucide-react";
import "./Home.css";

const QUICK = [
  { to: "/convert",  label: "Convert Crypto", sub: "Instant naira payout", Icon: ArrowLeftRight, color: "green" },
  { to: "/transfer", label: "Send Money",      sub: "Zero-fee transfers",   Icon: Send,           color: "gold" },
  { to: "/bills",    label: "Pay Bills",       sub: "Airtime, TV, Power",   Icon: Receipt,        color: "teal" },
  { to: "/rates",    label: "Live Rates",      sub: "Real-time prices",     Icon: TrendingUp,     color: "purple" },
];

const STATS = [
  { label: "Transactions",   value: "500K+",   sub: "processed daily" },
  { label: "Avg Payout",     value: "< 5 min", sub: "lightning fast" },
  { label: "Supported Coins",value: "7",       sub: "BTC, USDT & more" },
  { label: "Uptime",         value: "99.9%",   sub: "rock-solid reliability" },
];

const COINS = ["BTC", "USDT", "ETH", "SOL", "BNB", "USDC", "TRX"];

export default function Home() {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/rates")
      .then(r => { setRates(r.data.rates.slice(0, 4)); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  return (
    <div className="home anim-up">
      {/* ── Hero ── */}
      <section className="hero">
        <div className="glow-blob" style={{ width:340, height:340, background:"var(--green-glow)", top:-100, right:-80 }} />
        <div className="glow-blob" style={{ width:200, height:200, background:"rgba(245,158,11,0.12)", bottom:0, left:40 }} />
        <div className="hero-content">
          <div className="hero-badge badge badge-green"><Zap size={11} /> Nigeria's Smartest Fintech</div>
          <h1 className="hero-title">
            Convert, Send &<br />
            <span className="grad-text">Pay Instantly</span>
          </h1>
          <p className="hero-sub">
            Monexa gives you the fastest crypto-to-naira conversion, zero-fee transfers, and seamless bill payments — all in one secure platform.
          </p>
          <div className="hero-actions">
            <Link to="/convert" className="btn btn-primary btn-lg">Convert Crypto <ChevronRight size={16} /></Link>
            <Link to="/rates" className="btn btn-outline btn-lg">View Rates</Link>
          </div>
        </div>
        <div className="hero-coins">
          {COINS.map((c, i) => (
            <div key={c} className="coin-badge" style={{ animationDelay: `${i * 0.1}s` }}>{c}</div>
          ))}
        </div>
      </section>

      {/* ── Quick Actions ── */}
      <section className="quick-section">
        <h2 className="section-title">Quick Actions</h2>
        <div className="quick-grid">
          {QUICK.map(({ to, label, sub, Icon, color }) => (
            <Link key={to} to={to} className={`quick-card q-${color}`}>
              <div className="quick-icon"><Icon size={20} /></div>
              <div>
                <p className="quick-label">{label}</p>
                <p className="quick-sub">{sub}</p>
              </div>
              <ChevronRight size={16} className="quick-arrow" />
            </Link>
          ))}
        </div>
      </section>

      {/* ── Live Rate Snapshot ── */}
      <section className="rates-section">
        <div className="section-header">
          <h2 className="section-title">Live Rates</h2>
          <Link to="/rates" className="btn btn-outline" style={{ padding: "7px 14px", fontSize: 13 }}>
            View All <ChevronRight size={13} />
          </Link>
        </div>
        <div className="rates-grid">
          {loading
            ? [1,2,3,4].map(i => <div key={i} className="rate-card skeleton" style={{height:88}} />)
            : rates.map(r => (
                <div key={r.coin} className="rate-card card card-sm">
                  <div className="rate-top">
                    <span className="rate-coin">{r.coin}</span>
                    <span className={`badge ${parseFloat(r.change) >= 0 ? "badge-green" : "badge-red"}`}>
                      {parseFloat(r.change) >= 0 ? "+" : ""}{r.change}%
                    </span>
                  </div>
                  <p className="rate-naira">₦{Number(r.naira).toLocaleString()}</p>
                  <p className="rate-usd">${Number(r.usd).toLocaleString()}</p>
                </div>
              ))
          }
        </div>
      </section>

      {/* ── Stats ── */}
      <section className="stats-section">
        <div className="stats-grid">
          {STATS.map(s => (
            <div key={s.label} className="stat-item">
              <p className="stat-val">{s.value}</p>
              <p className="stat-label">{s.label}</p>
              <p className="stat-sub">{s.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Why Monexa ── */}
      <section className="why-section">
        <h2 className="section-title">Why Monexa?</h2>
        <div className="why-grid">
          {[
            { Icon: Zap,    title: "Lightning Fast",   desc: "Convert crypto and receive naira in your bank within 2–5 minutes, every time." },
            { Icon: Shield, title: "Bank-Grade Secure", desc: "End-to-end encryption and compliance-first infrastructure keeps your funds safe." },
            { Icon: Clock,  title: "24/7 Available",   desc: "No closing hours. Monexa works around the clock, weekends and holidays included." },
          ].map(({ Icon, title, desc }) => (
            <div key={title} className="why-card card">
              <div className="why-icon"><Icon size={22} /></div>
              <h3 className="why-title">{title}</h3>
              <p className="why-desc">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
