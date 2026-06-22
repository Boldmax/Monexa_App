import React, { useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import {
  LayoutDashboard, ArrowLeftRight, Send, Receipt,
  TrendingUp, History, MessageSquare, Info, Menu,
  X, Zap, LogOut, UserCircle, Shield, PlusCircle
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Layout.css";

const NAV = [
  { to: "/",             label: "Dashboard",   Icon: LayoutDashboard },
  { to: "/convert",      label: "Convert",     Icon: ArrowLeftRight  },
  { to: "/transfer",     label: "Transfer",    Icon: Send            },
  { to: "/fund-wallet",  label: "Fund Wallet", Icon: PlusCircle      },
  { to: "/bills",        label: "Bills",       Icon: Receipt         },
  { to: "/rates",        label: "Live Rates",  Icon: TrendingUp      },
  { to: "/transactions", label: "History",     Icon: History         },
  { to: "/support",      label: "Support",     Icon: MessageSquare   },
  { to: "/profile",      label: "Profile",     Icon: UserCircle      },
  { to: "/about",        label: "About",       Icon: Info            },
];

export default function Layout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();

  return (
    <div className="layout">
      <aside className={`sidebar ${open ? "open" : ""}`}>
        <div className="sidebar-logo">
          <div className="logo-icon"><Zap size={18} /></div>
          <span className="logo-text">MONEXA</span>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ to, label, Icon }) => (
            <NavLink key={to} to={to} end={to === "/"}
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              onClick={() => setOpen(false)}>
              <Icon size={17} /><span>{label}</span>
              {to === "/rates" && <span className="nav-live">LIVE</span>}
            </NavLink>
          ))}
          {/* Admin link — only for admins */}
          {user?.role === "admin" && (
            <NavLink to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              style={{ marginTop: 6, borderTop: "1px solid var(--border)", paddingTop: 10 }}
              onClick={() => setOpen(false)}>
              <Shield size={17} style={{ color: "var(--gold-light)" }} />
              <span style={{ color: "var(--gold-light)" }}>Admin Panel</span>
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar"><UserCircle size={14} /></div>
            <div className="user-details">
              <p className="user-name">{user?.fullName}</p>
              <p className="user-email">{user?.email}</p>
            </div>
          </div>
          <button className="btn btn-outline btn-full logout-btn" onClick={logout}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {open && <div className="sidebar-overlay" onClick={() => setOpen(false)} />}

      <div className="main-wrapper">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="topbar-brand">
            <div className="logo-icon sm"><Zap size={14} /></div>
            <span>MONEXA</span>
          </div>
          <div className="topbar-right">
            {!user?.isVerified && (
              <span style={{ fontSize:11, color:"var(--gold)", border:"1px solid var(--gold-dim)", padding:"3px 8px", borderRadius:99, background:"var(--gold-dim)" }}>
                ⚠ Verify email
              </span>
            )}
            <span className="topbar-status"><span className="dot" />Live</span>
          </div>
        </header>
        <main className="main-content"><Outlet /></main>
      </div>
    </div>
  );
}
