import React, { useState, useEffect, useCallback } from "react";
import api from "../api";
import {
  LayoutDashboard, Users, MessageSquare, RefreshCw,
  Trash2, PauseCircle, PlayCircle, PlusCircle, X,
  CheckCircle, Clock, AlertCircle, ChevronLeft, ChevronRight,
  Search, TrendingUp, Wallet, Activity, ShieldAlert
} from "lucide-react";
import "./AdminPanel.css";

// ── Helpers ──────────────────────────────────────────────────────────────────
const fmt = n => Number(n || 0).toLocaleString("en-NG");
const fmtDate = s => s ? new Date(s).toLocaleDateString("en-NG", { day:"2-digit", month:"short", year:"numeric" }) : "—";

function StatusBadge({ status }) {
  const map = {
    open:        { label: "Open",        color: "badge-red"    },
    in_progress: { label: "In Progress", color: "badge-gold"   },
    resolved:    { label: "Resolved",    color: "badge-green"  },
  };
  const { label, color } = map[status] || { label: status, color: "badge-dim" };
  return <span className={`badge ${color}`}>{label}</span>;
}

// ── DASHBOARD tab ─────────────────────────────────────────────────────────────
function Dashboard() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/admin/dashboard")
      .then(r => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="admin-loading"><RefreshCw className="spin-icon" size={24} /></div>;
  if (!data)   return <p className="admin-error">Failed to load dashboard data.</p>;

  const { stats, recentTransactions } = data;

  const statCards = [
    { label: "Total Users",       value: fmt(stats.users.total),            sub: `+${stats.users.newThisWeek} this week`,      Icon: Users,       color: "green" },
    { label: "Active Users",      value: fmt(stats.users.active),           sub: `${stats.users.suspended} suspended`,          Icon: Activity,    color: "green" },
    { label: "Total Wallet Funds",value: `₦${fmt(stats.wallets.totalBalance)}`, sub: "across all users",                        Icon: Wallet,      color: "gold"  },
    { label: "Transactions",      value: fmt(stats.transactions.total),     sub: `${stats.transactions.thisWeek} this week`,    Icon: TrendingUp,  color: "green" },
    { label: "Open Feedbacks",    value: fmt(stats.feedbacks.open),         sub: `${stats.feedbacks.total} total`,              Icon: MessageSquare, color: "gold"},
  ];

  return (
    <div className="admin-section">
      <h2 className="admin-section-title">Dashboard Overview</h2>

      <div className="admin-stats-grid">
        {statCards.map(({ label, value, sub, Icon, color }) => (
          <div key={label} className="card admin-stat-card">
            <div className={`admin-stat-icon icon-${color}`}><Icon size={20} /></div>
            <div>
              <p className="admin-stat-value">{value}</p>
              <p className="admin-stat-label">{label}</p>
              <p className="admin-stat-sub">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3 className="admin-table-title">Recent Transactions</h3>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th>
              </tr>
            </thead>
            <tbody>
              {recentTransactions.map(t => (
                <tr key={t.id}>
                  <td>
                    <div className="admin-user-cell">
                      <span className="admin-user-dot">{t.full_name?.[0]}</span>
                      <div>
                        <p>{t.full_name}</p>
                        <small>{t.email}</small>
                      </div>
                    </div>
                  </td>
                  <td><span className="admin-tag">{t.type}</span></td>
                  <td className="amount-cell">₦{fmt(t.amount)}</td>
                  <td>
                    <span className={`badge ${t.status === "completed" ? "badge-green" : t.status === "failed" ? "badge-red" : "badge-gold"}`}>
                      {t.status}
                    </span>
                  </td>
                  <td>{fmtDate(t.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── USERS tab ─────────────────────────────────────────────────────────────────
function UserManagement() {
  const [users, setUsers]       = useState([]);
  const [total, setTotal]       = useState(0);
  const [page, setPage]         = useState(1);
  const [search, setSearch]     = useState("");
  const [filter, setFilter]     = useState("");
  const [loading, setLoading]   = useState(true);
  const [msg, setMsg]           = useState({ type: "", text: "" });

  // Credit wallet modal
  const [creditModal, setCreditModal] = useState(null); // { user }
  const [creditForm, setCreditForm]   = useState({ amount: "", note: "" });
  const [creditLoading, setCreditLoading] = useState(false);

  // View transactions modal
  const [txModal, setTxModal]   = useState(null); // { user, txns }

  const LIMIT = 15;

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/admin/users", {
        params: { page, limit: LIMIT, search, status: filter },
      });
      setUsers(data.users);
      setTotal(data.total);
    } catch { setMsg({ type: "error", text: "Failed to load users" }); }
    setLoading(false);
  }, [page, search, filter]);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleDelete = async (u) => {
    if (!window.confirm(`Delete ${u.full_name}'s account? This is permanent.`)) return;
    try {
      await api.delete(`/api/admin/users/${u.id}`);
      setMsg({ type: "success", text: `${u.full_name}'s account deleted.` });
      fetchUsers();
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Delete failed." });
    }
  };

  const handleToggleSuspend = async (u) => {
    const action = u.is_active ? "suspend" : "unsuspend";
    if (!window.confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} ${u.full_name}?`)) return;
    try {
      const { data } = await api.patch(`/api/admin/users/${u.id}/suspend`);
      setMsg({ type: "success", text: data.message });
      fetchUsers();
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Action failed." });
    }
  };

  const handleCredit = async () => {
    if (!creditForm.amount || isNaN(creditForm.amount) || parseFloat(creditForm.amount) <= 0) {
      setMsg({ type: "error", text: "Enter a valid amount." }); return;
    }
    setCreditLoading(true);
    try {
      const { data } = await api.post(`/api/admin/users/${creditModal.id}/credit-wallet`, {
        amount: parseFloat(creditForm.amount),
        note: creditForm.note,
      });
      setMsg({ type: "success", text: data.message });
      setCreditModal(null);
      setCreditForm({ amount: "", note: "" });
      fetchUsers();
    } catch (e) {
      setMsg({ type: "error", text: e.response?.data?.message || "Credit failed." });
    }
    setCreditLoading(false);
  };

  const openTxModal = async (u) => {
    try {
      const { data } = await api.get(`/api/admin/users/${u.id}/transactions`);
      setTxModal({ user: u, txns: data.transactions });
    } catch { setMsg({ type: "error", text: "Failed to load transactions." }); }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="admin-section">
      <h2 className="admin-section-title">User Management</h2>

      {msg.text && (
        <div className={`admin-msg admin-msg-${msg.type}`}>
          {msg.type === "success" ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
          {msg.text}
          <button onClick={() => setMsg({ type: "", text: "" })} className="admin-msg-close"><X size={14} /></button>
        </div>
      )}

      {/* Filters */}
      <div className="admin-filters card">
        <div className="admin-search-wrap">
          <Search size={15} className="admin-search-icon" />
          <input className="input admin-search" placeholder="Search name, email or phone…"
            value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <div className="admin-filter-btns">
          {["", "active", "suspended"].map(f => (
            <button key={f} className={`btn btn-sm ${filter === f ? "btn-primary" : "btn-outline"}`}
              onClick={() => { setFilter(f); setPage(1); }}>
              {f === "" ? "All" : f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="admin-loading"><RefreshCw className="spin-icon" size={24} /></div>
      ) : (
        <div className="card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th><th>Phone</th><th>Wallet Balance</th><th>Status</th><th>Joined</th><th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div className="admin-user-cell">
                        <span className="admin-user-dot">{u.full_name?.[0]}</span>
                        <div>
                          <p>{u.full_name}</p>
                          <small>{u.email}</small>
                        </div>
                      </div>
                    </td>
                    <td>{u.phone}</td>
                    <td className="amount-cell">₦{fmt(u.wallet_balance)}</td>
                    <td>
                      <span className={`badge ${u.is_active ? "badge-green" : "badge-red"}`}>
                        {u.is_active ? "Active" : "Suspended"}
                      </span>
                    </td>
                    <td>{fmtDate(u.created_at)}</td>
                    <td>
                      <div className="admin-actions">
                        <button title="Credit Wallet" className="admin-action-btn action-gold"
                          onClick={() => { setCreditModal(u); setCreditForm({ amount: "", note: "" }); }}>
                          <PlusCircle size={14} />
                        </button>
                        <button title="View Transactions" className="admin-action-btn action-blue"
                          onClick={() => openTxModal(u)}>
                          <Activity size={14} />
                        </button>
                        <button title={u.is_active ? "Suspend" : "Unsuspend"}
                          className={`admin-action-btn ${u.is_active ? "action-red" : "action-green"}`}
                          onClick={() => handleToggleSuspend(u)}>
                          {u.is_active ? <PauseCircle size={14} /> : <PlayCircle size={14} />}
                        </button>
                        <button title="Delete Account" className="admin-action-btn action-red"
                          onClick={() => handleDelete(u)}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: "center", color: "var(--text-dim)", padding: 32 }}>No users found</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="admin-pagination">
              <span className="admin-pag-info">{total} users · Page {page} of {totalPages}</span>
              <div className="admin-pag-btns">
                <button className="btn btn-sm btn-outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                  <ChevronLeft size={14} /> Prev
                </button>
                <button className="btn btn-sm btn-outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                  Next <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Credit Wallet Modal */}
      {creditModal && (
        <div className="admin-modal-overlay" onClick={() => setCreditModal(null)}>
          <div className="admin-modal" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3>Credit Wallet</h3>
              <button className="admin-modal-close" onClick={() => setCreditModal(null)}><X size={18} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-user">
                <span className="admin-user-dot large">{creditModal.full_name?.[0]}</span>
                <div>
                  <p className="modal-user-name">{creditModal.full_name}</p>
                  <p className="modal-user-email">{creditModal.email}</p>
                  <p className="modal-balance">Current Balance: <strong>₦{fmt(creditModal.wallet_balance)}</strong></p>
                </div>
              </div>
              <div className="field" style={{ marginTop: 20 }}>
                <label className="label">Amount (₦)</label>
                <input className="input" type="number" placeholder="e.g. 5000"
                  value={creditForm.amount}
                  onChange={e => setCreditForm(f => ({ ...f, amount: e.target.value }))} />
              </div>
              <div className="field">
                <label className="label">Note (optional)</label>
                <input className="input" type="text" placeholder="Reason for credit"
                  value={creditForm.note}
                  onChange={e => setCreditForm(f => ({ ...f, note: e.target.value }))} />
              </div>
              {msg.type === "error" && msg.text && (
                <p className="msg-error" style={{ marginTop: 8 }}>{msg.text}</p>
              )}
            </div>
            <div className="admin-modal-footer">
              <button className="btn btn-outline" onClick={() => setCreditModal(null)}>Cancel</button>
              <button className="btn btn-gold" onClick={handleCredit} disabled={creditLoading}>
                {creditLoading ? <><RefreshCw size={14} className="spin-icon" /> Crediting…</> : <><PlusCircle size={14} /> Credit Wallet</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transactions Modal */}
      {txModal && (
        <div className="admin-modal-overlay" onClick={() => setTxModal(null)}>
          <div className="admin-modal admin-modal-lg" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-head">
              <h3>{txModal.user.full_name} — Transactions</h3>
              <button className="admin-modal-close" onClick={() => setTxModal(null)}><X size={18} /></button>
            </div>
            <div className="admin-modal-body">
              {txModal.txns.length === 0 ? (
                <p style={{ color: "var(--text-dim)", textAlign: "center", padding: 24 }}>No transactions yet</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead><tr><th>Type</th><th>Amount</th><th>Status</th><th>Description</th><th>Date</th></tr></thead>
                    <tbody>
                      {txModal.txns.map(t => (
                        <tr key={t.id}>
                          <td><span className="admin-tag">{t.type}</span></td>
                          <td className="amount-cell">₦{fmt(t.amount)}</td>
                          <td><span className={`badge ${t.status === "completed" ? "badge-green" : t.status === "failed" ? "badge-red" : "badge-gold"}`}>{t.status}</span></td>
                          <td style={{ maxWidth: 200, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.description || "—"}</td>
                          <td>{fmtDate(t.created_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── FEEDBACK tab ──────────────────────────────────────────────────────────────
function Feedbacks() {
  const [feedbacks, setFeedbacks] = useState([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [filter, setFilter]       = useState("");
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState(null);
  const [reply, setReply]         = useState("");
  const [replyStatus, setReplyStatus] = useState("");
  const [saving, setSaving]       = useState(false);
  const [msg, setMsg]             = useState({ type: "", text: "" });

  const LIMIT = 15;

  const fetchFeedbacks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/api/admin/feedbacks", {
        params: { page, limit: LIMIT, status: filter || undefined },
      });
      setFeedbacks(data.feedbacks);
      setTotal(data.total);
    } catch { setMsg({ type: "error", text: "Failed to load feedbacks." }); }
    setLoading(false);
  }, [page, filter]);

  useEffect(() => { fetchFeedbacks(); }, [fetchFeedbacks]);

  const openFeedback = (f) => {
    setSelected(f);
    setReply(f.admin_reply || "");
    setReplyStatus(f.status);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/api/admin/feedbacks/${selected.id}`, {
        status: replyStatus,
        adminReply: reply || undefined,
      });
      setMsg({ type: "success", text: "Feedback updated." });
      setSelected(null);
      fetchFeedbacks();
    } catch {
      setMsg({ type: "error", text: "Failed to save." });
    }
    setSaving(false);
  };

  const totalPages = Math.ceil(total / LIMIT);
  const catIcon = { transaction: "💸", account: "👤", technical: "🔧", general: "💬" };

  return (
    <div className="admin-section">
      <h2 className="admin-section-title">User Feedback & Support</h2>

      {msg.text && (
        <div className={`admin-msg admin-msg-${msg.type}`}>
          {msg.type === "success" ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
          {msg.text}
          <button onClick={() => setMsg({ type: "", text: "" })} className="admin-msg-close"><X size={14} /></button>
        </div>
      )}

      <div className="admin-filters card">
        <div className="admin-filter-btns">
          {[["", "All"], ["open", "Open"], ["in_progress", "In Progress"], ["resolved", "Resolved"]].map(([val, label]) => (
            <button key={val} className={`btn btn-sm ${filter === val ? "btn-primary" : "btn-outline"}`}
              onClick={() => { setFilter(val); setPage(1); }}>
              {label}
            </button>
          ))}
        </div>
        <span className="admin-pag-info">{total} total</span>
      </div>

      {loading ? (
        <div className="admin-loading"><RefreshCw className="spin-icon" size={24} /></div>
      ) : (
        <div className="admin-feedback-list">
          {feedbacks.map(f => (
            <div key={f.id} className="card admin-feedback-card" onClick={() => openFeedback(f)}>
              <div className="feedback-card-head">
                <div className="feedback-cat">{catIcon[f.category] || "💬"}</div>
                <div className="feedback-meta">
                  <p className="feedback-subject">{f.subject}</p>
                  <p className="feedback-from">{f.full_name} · {f.email}</p>
                </div>
                <StatusBadge status={f.status} />
              </div>
              <p className="feedback-preview">{f.message.slice(0, 120)}{f.message.length > 120 ? "…" : ""}</p>
              <p className="feedback-date">{fmtDate(f.created_at)}</p>
            </div>
          ))}
          {feedbacks.length === 0 && (
            <div className="card" style={{ textAlign: "center", padding: 48, color: "var(--text-dim)" }}>
              <MessageSquare size={40} style={{ marginBottom: 12, opacity: 0.4 }} />
              <p>No feedbacks found</p>
            </div>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="admin-pagination">
          <span className="admin-pag-info">Page {page} of {totalPages}</span>
          <div className="admin-pag-btns">
            <button className="btn btn-sm btn-outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft size={14} /> Prev
            </button>
            <button className="btn btn-sm btn-outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Feedback Detail Modal */}
      {selected && (
        <div className="admin-modal-overlay" onClick={() => setSelected(null)}>
          <div className="admin-modal admin-modal-lg" onClick={e => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h3>{selected.subject}</h3>
                <p style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                  From {selected.full_name} ({selected.email}) · {fmtDate(selected.created_at)}
                </p>
              </div>
              <button className="admin-modal-close" onClick={() => setSelected(null)}><X size={18} /></button>
            </div>
            <div className="admin-modal-body">
              <div className="feedback-detail-msg">
                <p className="feedback-detail-label">User Message</p>
                <p>{selected.message}</p>
              </div>

              <div className="field" style={{ marginTop: 20 }}>
                <label className="label">Status</label>
                <select className="input" value={replyStatus} onChange={e => setReplyStatus(e.target.value)}>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>

              <div className="field">
                <label className="label">Reply to User (optional)</label>
                <textarea className="input" rows={4} placeholder="Write a reply to the user…"
                  value={reply} onChange={e => setReply(e.target.value)}
                  style={{ resize: "vertical", minHeight: 96 }} />
              </div>
            </div>
            <div className="admin-modal-footer">
              <button className="btn btn-outline" onClick={() => setSelected(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
                {saving ? <><RefreshCw size={14} className="spin-icon" /> Saving…</> : <><CheckCircle size={14} /> Save Response</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── MAIN ADMIN PANEL ──────────────────────────────────────────────────────────
export default function AdminPanel() {
  const [tab, setTab] = useState("dashboard");

  const TABS = [
    { id: "dashboard", label: "Dashboard",        Icon: LayoutDashboard },
    { id: "users",     label: "User Management",  Icon: Users           },
    { id: "feedbacks", label: "Feedback & Support",Icon: MessageSquare   },
  ];

  return (
    <div className="admin-page anim-up">
      <div className="page-head">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div className="admin-shield-icon"><ShieldAlert size={20} /></div>
          <div>
            <h1 className="page-title">Admin Panel</h1>
            <p className="page-sub">Manage users, wallets, and support tickets</p>
          </div>
        </div>
      </div>

      {/* Tab bar */}
      <div className="admin-tabs">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id}
            className={`admin-tab ${tab === id ? "active" : ""}`}
            onClick={() => setTab(id)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === "dashboard" && <Dashboard />}
      {tab === "users"     && <UserManagement />}
      {tab === "feedbacks" && <Feedbacks />}
    </div>
  );
}
