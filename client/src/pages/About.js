import React from "react";
import { Zap, Shield, Users, Globe } from "lucide-react";
import "./About.css";

export default function About() {
  return (
    <div className="about anim-up">
      <div className="about-hero card">
        <div className="glow-blob" style={{ width:300,height:300,background:"var(--green-glow)",top:-80,right:-80 }} />
        <div className="about-hero-content">
          <div className="about-logo"><Zap size={22} /></div>
          <h1 className="about-brand">Monexa</h1>
          <p className="about-tagline">Nigeria's fastest crypto-to-naira platform</p>
          <p className="about-desc">
            Monexa is a next-generation Nigerian fintech platform designed to bridge the gap between
            digital assets and everyday financial needs. From instant crypto conversions to seamless bill
            payments, we empower freelancers, creators, traders, and small businesses to access their
            money faster than ever before.
          </p>
        </div>
      </div>

      <div className="about-grid">
        {[
          { Icon: Zap,    title: "Instant Conversion", desc: "Convert BTC, USDT, ETH, SOL, BNB, USDC, and TRX directly to your Nigerian bank account in minutes — automatically, no manual P2P needed." },
          { Icon: Shield, title: "Secure & Compliant",  desc: "Built on bank-grade encryption with full regulatory compliance, transparent fee structure, and zero hidden charges." },
          { Icon: Users,  title: "Built for Nigeria",   desc: "Designed specifically for Nigerian freelancers, remote workers, traders, and small business owners who receive payments in crypto." },
          { Icon: Globe,  title: "Expanding Africa",    desc: "Starting with Nigeria — Africa's largest crypto market — with clear infrastructure for growth across the continent." },
        ].map(({ Icon, title, desc }) => (
          <div key={title} className="about-card card">
            <div className="about-icon"><Icon size={20} /></div>
            <h3 className="about-card-title">{title}</h3>
            <p className="about-card-desc">{desc}</p>
          </div>
        ))}
      </div>

      <div className="about-coins card">
        <h2 className="about-section-title">Supported Assets</h2>
        <div className="coins-list">
          {["Bitcoin (BTC)", "Tether (USDT)", "Ethereum (ETH)", "Solana (SOL)", "BNB", "USD Coin (USDC)", "TRON (TRX)"].map(c => (
            <span key={c} className="coin-pill">{c}</span>
          ))}
        </div>
      </div>

      <div className="about-footer">
        <p>© {new Date().getFullYear()} Monexa Technologies Limited. All rights reserved.</p>
        <p>Built with React + Node.js · Powered by fast, secure infrastructure</p>
      </div>
    </div>
  );
}
