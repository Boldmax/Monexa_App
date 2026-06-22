import React, { useState, useEffect, useCallback } from "react";
import { Search, RefreshCw, Trash2, UserCheck, UserX, PlusCircle, X, ChevronUp, Eye } from "lucide-react";
import api from "../../api";
import "./Admin.css";
//ChevronDown,
const fmt    = n  => n ? `₦${Number(n).toLocaleString(undefined,{maximumFractionDigits:0})}` : "₦0";
const fmtDate= d  => new Date(d).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"});

export default function AdminUsers() {
  const [users, setUsers]     = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expandedId, setExpandedId]     = useState(null);
  const [expandedData, setExpandedData] = useState({});

  // Modals
  const [creditModal, setCreditModal]   = useState(null); // user obj
  const [deleteModal, setDeleteModal]   = useState(null); // user obj
  const [creditAmount, setCreditAmount] = useState("");
  const [creditNote, setCreditNote]     = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg]       = useState("");

  const load = useCallback(async (p=1, reset=false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page:p, limit:15 });
      if (search)       params.append("search", search);
      if (statusFilter) params.append("status", statusFilter);
      const { data } = await api.get(`/api/admin/users?${params}`);
      setUsers(prev => reset ? data.users : [...prev, ...data.users]);
      setTotal(data.total);
      setPage(p);
    } catch {}
    setLoading(false);
  }, [search, statusFilter]);

  useEffect(() => { load(1, true); }, [load]);

  const loadUserDetail = async (id) => {
    if (expandedId === id) { setExpandedId(null); return; }
    setExpandedId(id);
    if (expandedData[id]) return;
    try {
      const { data } = await api.get(`/api/admin/users/${id}`);
      setExpandedData(prev => ({ ...prev, [id]: data }));
    } catch {}
  };

  const handleStatusToggle = async (user) => {
    try {
      const { data } = await api.patch(`/api/admin/users/${user.id}/status`, { is_active: !user.is_active });
      setUsers(prev => prev.map(u => u.id === user.id ? { ...u, is_active: !user.is_active } : u));
      setActionMsg(data.message);
      setTimeout(() => setActionMsg(""), 3000);
    } catch (e) {
      setActionMsg(e.response?.data?.message || "Action failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteModal) return;
    setActionLoading(true);
    try {
      const { data } = await api.delete(`/api/admin/users/${deleteModal.id}`);
      setUsers(prev => prev.filter(u => u.id !== deleteModal.id));
      setDeleteModal(null);
      setActionMsg(data.message);
      setTimeout(() => setActionMsg(""), 3000);
    } catch (e) {
      setActionMsg(e.response?.data?.message || "Delete failed");
    }
    setActionLoading(false);
  };

  const handleCredit = async () => {
    if (!creditModal || !creditAmount) return;
    setActionLoading(true);
    try {
      const { data } = await api.post(`/api/admin/users/${creditModal.id}/credit`, {
        amount: parseFloat(creditAmount), note: creditNote
      });
      setUsers(prev => prev.map(u => u.id === creditModal.id ? { ...u, balance: data.newBalance } : u));
      setCreditModal(null); setCreditAmount(""); setCreditNote("");
      setActionMsg(data.message);
      setTimeout(() => setActionMsg(""), 3000);
    } catch (e) {
      setActionMsg(e.response?.data?.message || "Credit failed");
    }
    setActionLoading(false);
  };

  return (
    <div className="anim-up">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">User Management</h1>
          <p className="admin-page-sub">{total} total users</p>
        </div>
      </div>

      {actionMsg && (
        <div className="msg-success" style={{ marginBottom:14, display:"flex", justifyContent:"space-between" }}>
          {actionMsg}
          <button style={{ background:"none",border:"none",cursor:"pointer",color:"inherit" }} onClick={() => setActionMsg("")}><X size={14}/></button>
        </div>
      )}

      {/* Toolbar */}
      <div className="admin-toolbar">
        <div style={{ position:"relative", flex:1, maxWidth:300 }}>
          <Search size={14} style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"var(--text-dim)", pointerEvents:"none" }} />
          <input className="input" style={{ paddingLeft:36 }} placeholder="Search name, email, phone…"
            value={search} onChange={e => { setSearch(e.target.value); }}
            onKeyDown={e => e.key==="Enter" && load(1,true)} />
        </div>
        <select className="input" style={{ width:150 }} value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); }}>
          <option value="">All Users</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="verified">Verified</option>
        </select>
        <button className="btn btn-outline" onClick={() => load(1,true)} disabled={loading}>
          <RefreshCw size={13} className={loading?"spin-icon":""} /> Search
        </button>
      </div>

      {/* Table */}
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Status</th>
              <th>Balance</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0
              ? [1,2,3,4,5].map(i => (
                  <tr key={i}><td colSpan={5}><div className="skeleton" style={{height:32,borderRadius:6}} /></td></tr>
                ))
              : users.map(u => (
                <React.Fragment key={u.id}>
                  <tr>
                    <td>
                      <p style={{fontWeight:600,fontSize:13}}>{u.full_name}</p>
                      <p style={{fontSize:11,color:"var(--text-dim)"}}>{u.email}</p>
                      {u.phone && <p style={{fontSize:11,color:"var(--text-dim)"}}>{u.phone}</p>}
                    </td>
                    <td>
                      <div style={{display:"flex",flexDirection:"column",gap:4}}>
                        <span className={`badge ${u.is_active?"badge-active":"badge-inactive"}`} style={{fontSize:10,width:"fit-content"}}>
                          {u.is_active?"Active":"Inactive"}
                        </span>
                        <span className={`badge ${u.is_verified?"badge-active":"badge-inactive"}`} style={{fontSize:10,width:"fit-content"}}>
                          {u.is_verified?"Verified":"Unverified"}
                        </span>
                      </div>
                    </td>
                    <td style={{fontWeight:600}}>{fmt(u.balance)}</td>
                    <td style={{fontSize:12,color:"var(--text-muted)"}}>{fmtDate(u.created_at)}</td>
                    <td>
                      <div className="tbl-actions">
                        <button className="tbl-btn" title="View details" onClick={() => loadUserDetail(u.id)}>
                          {expandedId===u.id ? <ChevronUp size={12}/> : <Eye size={12}/>}
                        </button>
                        <button className="tbl-btn gold" title="Credit wallet" onClick={() => setCreditModal(u)}>
                          <PlusCircle size={12}/> Credit
                        </button>
                        <button className="tbl-btn primary" title={u.is_active?"Deactivate":"Activate"}
                          onClick={() => handleStatusToggle(u)}>
                          {u.is_active ? <UserX size={12}/> : <UserCheck size={12}/>}
                          {u.is_active ? "Deactivate" : "Activate"}
                        </button>
                        <button className="tbl-btn danger" title="Delete user" onClick={() => setDeleteModal(u)}>
                          <Trash2 size={12}/> Delete
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Expanded detail row */}
                  {expandedId === u.id && expandedData[u.id] && (
                    <tr>
                      <td colSpan={5} style={{padding:0}}>
                        <div style={{background:"var(--bg)",padding:"16px 20px",borderTop:"1px solid var(--border)"}}>
                          <p style={{fontSize:12,fontWeight:700,color:"var(--text-muted)",marginBottom:12,textTransform:"uppercase",letterSpacing:"0.06em"}}>
                            Recent Transactions
                          </p>
                          {expandedData[u.id].transactions?.length === 0
                            ? <p style={{fontSize:13,color:"var(--text-dim)"}}>No transactions yet.</p>
                            : (
                              <table className="admin-table" style={{fontSize:12}}>
                                <thead><tr><th>Type</th><th>Amount</th><th>Status</th><th>Date</th><th>Ref</th></tr></thead>
                                <tbody>
                                  {expandedData[u.id].transactions.slice(0,5).map(tx => (
                                    <tr key={tx.id}>
                                      <td style={{textTransform:"capitalize"}}>{tx.type}</td>
                                      <td>{fmt(tx.net_amount||tx.amount_naira)}</td>
                                      <td><span className={`badge badge-${tx.status==="completed"?"active":"inactive"}`} style={{fontSize:10}}>{tx.status}</span></td>
                                      <td>{fmtDate(tx.created_at)}</td>
                                      <td style={{fontFamily:"monospace",fontSize:11,color:"var(--text-dim)"}}>{tx.reference}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )
                          }
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            }
          </tbody>
        </table>
      </div>

      {users.length < total && (
        <button className="btn btn-outline btn-full" style={{marginTop:12}} onClick={() => load(page+1)} disabled={loading}>
          {loading ? <><RefreshCw size={13} className="spin-icon"/> Loading…</> : `Load More (${total-users.length} remaining)`}
        </button>
      )}

      {/* Credit Modal */}
      {creditModal && (
        <div className="admin-modal-overlay" onClick={e => e.target===e.currentTarget && setCreditModal(null)}>
          <div className="admin-modal">
            <p className="admin-modal-title">💰 Credit Wallet</p>
            <p style={{fontSize:13,color:"var(--text-muted)",marginBottom:20}}>
              Adding funds to <strong>{creditModal.full_name}</strong>'s wallet ({creditModal.email})
            </p>
            <div className="field" style={{marginBottom:14}}>
              <label className="label">Amount (₦)</label>
              <input className="input" type="number" placeholder="e.g. 10000"
                value={creditAmount} onChange={e => setCreditAmount(e.target.value)} />
            </div>
            <div className="field">
              <label className="label">Note (optional)</label>
              <input className="input" placeholder="Reason for credit"
                value={creditNote} onChange={e => setCreditNote(e.target.value)} />
            </div>
            <div className="admin-modal-actions">
              <button className="btn btn-outline" onClick={() => { setCreditModal(null); setCreditAmount(""); setCreditNote(""); }}>Cancel</button>
              <button className="btn btn-gold" onClick={handleCredit} disabled={actionLoading||!creditAmount}>
                {actionLoading ? <><RefreshCw size={13} className="spin-icon"/> Processing…</> : `Credit ₦${creditAmount||"0"}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteModal && (
        <div className="admin-modal-overlay" onClick={e => e.target===e.currentTarget && setDeleteModal(null)}>
          <div className="admin-modal">
            <p className="admin-modal-title">⚠️ Delete User</p>
            <p style={{fontSize:13,color:"var(--text-muted)",marginBottom:8}}>
              You are about to permanently delete <strong>{deleteModal.full_name}</strong> ({deleteModal.email}).
            </p>
            <p style={{fontSize:13,color:"#f87171"}}>
              This will delete all their transactions, wallet, and bank accounts. This action cannot be undone.
            </p>
            <div className="admin-modal-actions">
              <button className="btn btn-outline" onClick={() => setDeleteModal(null)}>Cancel</button>
              <button className="btn" style={{background:"rgba(239,68,68,0.15)",color:"#f87171",border:"1px solid rgba(239,68,68,0.3)"}}
                onClick={handleDelete} disabled={actionLoading}>
                {actionLoading ? <><RefreshCw size={13} className="spin-icon"/> Deleting…</> : <><Trash2 size={13}/> Delete Permanently</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
