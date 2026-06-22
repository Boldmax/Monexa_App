import React, { useState } from "react";
import { Outlet, NavLink, Navigate } from "react-router-dom";
import { LayoutDashboard, Users, ArrowLeftRight, MessageSquare, Menu, X, Shield, LogOut } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./Admin.css";

const NAV = [
  { to: "/admin",              label: "Dashboard",    Icon: LayoutDashboard, end: true },
  { to: "/admin/users",        label: "Users",        Icon: Users            },
  { to: "/admin/transactions", label: "Transactions", Icon: ArrowLeftRight   },
  { to: "/admin/feedback",     label: "Feedback",     Icon: MessageSquare    },
];

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar ${open ? "open" : ""}`}>
        <div className="admin-sidebar-logo">
          <div className="admin-logo-icon"><Shield size={16} /></div>
          <div>
            <p className="admin-logo-title">Monexa Admin</p>
            <p className="admin-logo-sub">Control Panel</p>
          </div>
        </div>

        <nav className="admin-nav">
          {NAV.map(({ to, label, Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `admin-nav-link ${isActive ? "active" : ""}`}
              onClick={() => setOpen(false)}>
              <Icon size={16} /><span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-info">
            <div className="admin-user-avatar">{user.fullName?.charAt(0)}</div>
            <div>
              <p className="admin-user-name">{user.fullName}</p>
              <p className="admin-user-role">Administrator</p>
            </div>
          </div>
          <button className="btn btn-outline btn-full" style={{ fontSize:13, marginTop:8 }} onClick={logout}>
            <LogOut size={13} /> Sign Out
          </button>
        </div>
      </aside>

      {open && <div className="admin-overlay" onClick={() => setOpen(false)} />}

      <div className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-btn" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="admin-topbar-brand">
            <Shield size={14} /> <span>Admin Panel</span>
          </div>
          <div style={{ marginLeft:"auto", display:"flex", alignItems:"center", gap:10 }}>
            <NavLink to="/" style={{ fontSize:12, color:"var(--text-muted)", textDecoration:"none" }}>
              ← Back to App
            </NavLink>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
