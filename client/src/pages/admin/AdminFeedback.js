import React, { useState, useEffect, useCallback } from "react";
import { MessageSquare, RefreshCw, X, ChevronDown, ChevronUp } from "lucide-react";
import api from "../../api";
import "./Admin.css";

const STATUS_COLOR = { open:"open", in_progress:"progress", resolved:"resolved" };
const CATEGORY_LABEL = { general:"General", payment:"Payment", technical:"Technical", account:"Account", other:"Other" };

export default function AdminFeedback() {
  const [items, setItems]     = useState([]);
  const [total, setTotal]     = useState(0);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatus] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [replyModal, setReplyModal] = useState(null);
  const [replyNote, setReplyNote]   = useState("");
  const [replyStatus, setReplyStatus] = useState("resolved");
  const [saving, setSaving]         = useState(false);
  const [msg, setMsg]               = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page:1, limit:50 });
      if (statusFilter) params.append("status", statusFilter);
      const { data } = await api.get(`/api/admin/feedback?${params}`);
      setItems(data.feedback || []);
      setTotal(data.total || 0);
    } catch {}
    setLoading(false);
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleUpdate = async () => {
    if (!replyModal) return;
    setSaving(true);
    try {
      const { data } = await api.patch(`/api/admin/feedback/${replyModal.id}`, {
        status:    replyStatus,
        adminNote: replyNote,
      });
      setItems(prev => prev.map(f => f.id===replyModal.id ? { ...f, ...data.feedback } : f));
      setReplyModal(null); setReplyNote("");
      setMsg("Feedback updated successfully");
      setTimeout(() => setMsg(""), 3000);
    } catch (e) {
      setMsg(e.response?.data?.message || "Update failed");
    }
    setSaving(false);
  };

  const fmtDate = d => new Date(d).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"});

  return (
    <div className="anim-up">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">User Feedback</h1>
          <p className="admin-page-sub">{total} support tickets</p>
        </div>
        <select className="input" style={{ width:160 }} value={statusFilter} onChange={e => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
        </select>
      </div>

      {msg && (
        <div className="msg-success" style={{ marginBottom:14, display:"flex", justifyContent:"space-between" }}>
          {msg}
          <button style={{ background:"none",border:"none",cursor:"pointer",color:"inherit" }} onClick={() => setMsg("")}><X size={14}/></button>
        </div>
      )}

      {loading ? (
        <div style={{ display:"flex",flexDirection:"column",gap:8 }}>
          {[1,2,3].map(i => <div key={i} className="skeleton" style={{ height:80,borderRadius:12 }} />)}
        </div>
      ) : items.length === 0 ? (
        <div style={{ textAlign:"center", padding:"60px 20px" }}>
          <MessageSquare size={40} style={{ color:"var(--text-dim)", margin:"0 auto 12px" }} />
          <p style={{ fontFamily:"var(--font-head)", fontSize:16, fontWeight:700 }}>No feedback yet</p>
          <p style={{ color:"var(--text-muted)", fontSize:13, marginTop:6 }}>User support tickets will appear here.</p>
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
          {items.map(f => (
            <div key={f.id} className="card" style={{ padding:0, overflow:"hidden" }}>
              {/* Header */}
              <button
                style={{ width:"100%", background:"none", border:"none", cursor:"pointer", padding:"16px 20px", display:"flex", alignItems:"center", gap:14, textAlign:"left" }}
                onClick={() => setExpandedId(expandedId===f.id ? null : f.id)}>
                <div style={{ flex:1 }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:4 }}>
                    <span className={`badge badge-${STATUS_COLOR[f.status]}`} style={{ fontSize:10 }}>{f.status.replace("_"," ")}</span>
                    <span className="badge" style={{ fontSize:10, background:"var(--surface2)", color:"var(--text-muted)" }}>{CATEGORY_LABEL[f.category]||f.category}</span>
                  </div>
                  <p style={{ fontWeight:600, fontSize:14 }}>{f.subject}</p>
                  <p style={{ fontSize:12, color:"var(--text-muted)", marginTop:2 }}>
                    From <strong>{f.full_name}</strong> ({f.email}) · {fmtDate(f.created_at)}
                  </p>
                </div>
                {expandedId===f.id ? <ChevronUp size={16} style={{color:"var(--text-dim)"}} /> : <ChevronDown size={16} style={{color:"var(--text-dim)"}} />}
              </button>

              {/* Expanded */}
              {expandedId === f.id && (
                <div style={{ borderTop:"1px solid var(--border)", padding:"16px 20px", background:"var(--bg)" }}>
                  <div style={{ marginBottom:14 }}>
                    <p style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:"0.06em", color:"var(--text-dim)", marginBottom:6 }}>Message</p>
                    <p style={{ fontSize:14, color:"var(--text)", lineHeight:1.7, whiteSpace:"pre-wrap" }}>{f.message}</p>
                  </div>
                  {f.admin_note && (
                    <div style={{ marginBottom:14, background:"var(--green-dim)", border:"1px solid rgba(74,222,128,0.15)", borderRadius:8, padding:"10px 14px" }}>
                      <p style={{ fontSize:11, fontWeight:700, color:"var(--green-light)", marginBottom:4 }}>Admin Note</p>
                      <p style={{ fontSize:13, color:"var(--text)" }}>{f.admin_note}</p>
                    </div>
                  )}
                  <button className="btn btn-primary" onClick={() => { setReplyModal(f); setReplyNote(f.admin_note||""); setReplyStatus(f.status); }}>
                    <MessageSquare size={14} /> Respond / Update
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Reply Modal */}
      {replyModal && (
        <div className="admin-modal-overlay" onClick={e => e.target===e.currentTarget && setReplyModal(null)}>
          <div className="admin-modal">
            <p className="admin-modal-title">Respond to Feedback</p>
            <p style={{ fontSize:13, color:"var(--text-muted)", marginBottom:20 }}>
              <strong>{replyModal.subject}</strong> from {replyModal.full_name}
            </p>
            <div className="field" style={{ marginBottom:14 }}>
              <label className="label">Update Status</label>
              <select className="input" value={replyStatus} onChange={e => setReplyStatus(e.target.value)}>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
            <div className="field">
              <label className="label">Admin Note (visible to team only)</label>
              <textarea className="input" rows={4} placeholder="Add a note about this ticket…"
                value={replyNote} onChange={e => setReplyNote(e.target.value)}
                style={{ resize:"vertical", minHeight:100 }} />
            </div>
            <div className="admin-modal-actions">
              <button className="btn btn-outline" onClick={() => setReplyModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={handleUpdate} disabled={saving}>
                {saving ? <><RefreshCw size={13} className="spin-icon"/> Saving…</> : "Save Update"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
