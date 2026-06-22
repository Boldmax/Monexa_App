import React, { useState } from "react";
import { Outlet, NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, Users, MessageSquare, Zap,
  Menu, X, LogOut, ShieldCheck, ChevronRight
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./AdminLayout.css";

const NAV = [
  { to: "/admin",           label: "Dashboard",  Icon: LayoutDashboard, end: true },
  { to: "/admin/users",     label: "Users",      Icon: Users            },
  { to: "/admin/feedbacks", label: "Feedbacks",  Icon: MessageSquare    },
];

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="admin-layout">
      {/* ── Sidebar ── */}
      <aside className={`admin-sidebar ${open ? "open" : ""}`}>
        <div className="admin-sidebar-logo">
          <div className="admin-logo-icon"><Zap size={16} /></div>
          <div>
            <span className="admin-logo-text">MONEXA</span>
            <span className="admin-logo-badge">Admin Panel</span>
          </div>
        </div>

        <nav className="admin-sidebar-nav">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `admin-nav-link ${isActive ? "active" : ""}`}
              onClick={() => setOpen(false)}
            >
              <Icon size={17} />
              <span>{label}</span>
              <ChevronRight size={14} className="nav-arrow" />
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-info">
            <div className="admin-user-avatar">
              <ShieldCheck size={14} />
            </div>
            <div className="admin-user-details">
              <p className="admin-user-name">{user?.fullName}</p>
              <p className="admin-user-role">Administrator</p>
            </div>
          </div>
          <button className="admin-logout-btn" onClick={handleLogout}>
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      {open && <div className="admin-overlay" onClick={() => setOpen(false)} />}

      {/* ── Main ── */}
      <div className="admin-main-wrapper">
        <header className="admin-topbar">
          <button className="admin-menu-btn" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="admin-topbar-brand">
            <div className="admin-logo-icon sm"><Zap size={12} /></div>
            <span>MONEXA</span>
            <span className="admin-topbar-badge">Admin</span>
          </div>
          <div className="admin-topbar-right">
            <span className="admin-topbar-status">
              <ShieldCheck size={13} /> Secure Mode
            </span>
          </div>
        </header>

        <main className="admin-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
