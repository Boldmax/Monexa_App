import React, { useState, useEffect } from "react";
import { MessageSquare, Send, RefreshCw, CheckCircle, ChevronDown, ChevronUp } from "lucide-react";
import api from "../api";
import "./Support.css";

const STATUS_COLOR = { open:"badge-blue", in_progress:"badge-gold", resolved:"badge-green" };
const STATUS_LABEL = { open:"Open", in_progress:"In Progress", resolved:"Resolved" };

const CATEGORIES = [
  { value:"payment",   label:"Payment Issue"    },
  { value:"technical", label:"Technical Problem" },
  { value:"account",   label:"Account Issue"     },
  { value:"general",   label:"General Enquiry"   },
  { value:"other",     label:"Other"             },
];

export default function Support() {
  const [tab, setTab]           = useState("new"); // "new" | "history"
  const [form, setForm]         = useState({ subject:"", message:"", category:"general" });
  const [loading, setLoading]   = useState(false);
  const [success, setSuccess]   = useState(false);
  const [error, setError]       = useState("");
  const [tickets, setTickets]   = useState([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [expandedId, setExpandedId]         = useState(null);

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (tab === "history") {
      setLoadingTickets(true);
      api.get("/api/feedback/mine")
        .then(r => { setTickets(r.data.feedback || []); setLoadingTickets(false); })
        .catch(() => setLoadingTickets(false));
    }
  }, [tab]);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await api.post("/api/feedback", form);
      setSuccess(true);
      setForm({ subject:"", message:"", category:"general" });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit. Please try again.");
    }
    setLoading(false);
  };

  const fmtDate = d => new Date(d).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"});

  return (
    <div className="support-page anim-up">
      <div className="page-head">
        <h1 className="page-title">Support</h1>
        <p className="page-sub">Need help? Submit a ticket and our team will respond shortly.</p>
      </div>

      <div className="support-tabs">
        {[["new","New Ticket"],["history","My Tickets"]].map(([id,label]) => (
          <button key={id} className={`profile-tab ${tab===id?"active":""}`} onClick={() => setTab(id)}>
            {id==="new" ? <MessageSquare size={14}/> : <CheckCircle size={14}/>}
            {label}
            {id==="history" && tickets.length > 0 && (
              <span style={{ background:"var(--green-dim)", color:"var(--green-light)", borderRadius:99, padding:"1px 7px", fontSize:10, fontWeight:700 }}>
                {tickets.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* New ticket form */}
      {tab === "new" && (
        <div style={{ maxWidth:560 }}>
          {success ? (
            <div className="card" style={{ textAlign:"center", padding:"40px 24px" }}>
              <CheckCircle size={48} color="var(--green)" style={{ margin:"0 auto 16px" }} />
              <h3 style={{ fontFamily:"var(--font-head)", fontSize:18, fontWeight:700, marginBottom:8 }}>Ticket Submitted!</h3>
              <p style={{ color:"var(--text-muted)", fontSize:14, marginBottom:24 }}>
                Our support team has received your message and will get back to you as soon as possible.
              </p>
              <button className="btn btn-primary" onClick={() => { setSuccess(false); setTab("history"); }}>
                View My Tickets
              </button>
            </div>
          ) : (
            <div className="card form-card">
              <form onSubmit={submit}>
                <div className="field">
                  <label className="label">Category</label>
                  <select className="input" value={form.category} onChange={set("category")}>
                    {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label className="label">Subject</label>
                  <input className="input" placeholder="Brief description of your issue"
                    value={form.subject} onChange={set("subject")} required maxLength={100} />
                </div>
                <div className="field">
                  <label className="label">Message</label>
                  <textarea className="input" rows={5}
                    placeholder="Describe your issue in detail. Include any transaction references if relevant."
                    value={form.message} onChange={set("message")} required minLength={20}
                    style={{ resize:"vertical", minHeight:120 }} />
                </div>
                {error && <p className="msg-error">{error}</p>}
                <button className="btn btn-primary btn-full btn-lg" type="submit" disabled={loading}>
                  {loading ? <><RefreshCw size={15} className="spin-icon"/> Submitting…</> : <><Send size={15}/> Submit Ticket</>}
                </button>
              </form>
            </div>
          )}

          {/* Info box */}
          <div className="support-info card" style={{ marginTop:16 }}>
            <p style={{ fontFamily:"var(--font-head)", fontSize:14, fontWeight:700, marginBottom:10 }}>What to expect</p>
            {[
              { t:"Response Time",  d:"Our team typically responds within 24–48 hours." },
              { t:"Payment Issues", d:"Provide your transaction reference for faster resolution." },
              { t:"Account Issues", d:"Include your registered email for verification." },
            ].map(i => (
              <div key={i.t} style={{ marginBottom:8 }}>
                <p style={{ fontSize:13, fontWeight:600, color:"var(--text)" }}>{i.t}</p>
                <p style={{ fontSize:12, color:"var(--text-muted)" }}>{i.d}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ticket history */}
      {tab === "history" && (
        <div style={{ maxWidth:680 }}>
          {loadingTickets ? (
            [1,2,3].map(i => <div key={i} className="skeleton" style={{ height:72, borderRadius:12, marginBottom:8 }} />)
          ) : tickets.length === 0 ? (
            <div className="card" style={{ textAlign:"center", padding:"48px 20px" }}>
              <MessageSquare size={36} style={{ color:"var(--text-dim)", margin:"0 auto 12px" }} />
              <p style={{ fontFamily:"var(--font-head)", fontSize:16, fontWeight:700 }}>No tickets yet</p>
              <p style={{ color:"var(--text-muted)", fontSize:13, marginTop:6, marginBottom:20 }}>Submit your first support ticket using the New Ticket tab.</p>
              <button className="btn btn-outline" onClick={() => setTab("new")}>Create Ticket</button>
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {tickets.map(t => (
                <div key={t.id} className="card" style={{ padding:0, overflow:"hidden" }}>
                  <button
                    style={{ width:"100%", background:"none", border:"none", cursor:"pointer", padding:"16px 18px", display:"flex", alignItems:"center", gap:12, textAlign:"left" }}
                    onClick={() => setExpandedId(expandedId===t.id ? null : t.id)}>
                    <div style={{ flex:1 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                        <span className={`badge ${STATUS_COLOR[t.status]||"badge-green"}`} style={{ fontSize:10 }}>{STATUS_LABEL[t.status]||t.status}</span>
                        <span style={{ fontSize:11, color:"var(--text-dim)" }}>{fmtDate(t.created_at)}</span>
                      </div>
                      <p style={{ fontWeight:600, fontSize:14 }}>{t.subject}</p>
                    </div>
                    {expandedId===t.id ? <ChevronUp size={15} style={{color:"var(--text-dim)"}} /> : <ChevronDown size={15} style={{color:"var(--text-dim)"}} />}
                  </button>
                  {expandedId===t.id && (
                    <div style={{ borderTop:"1px solid var(--border)", padding:"14px 18px", background:"var(--bg)" }}>
                      <p style={{ fontSize:13, color:"var(--text)", lineHeight:1.7, whiteSpace:"pre-wrap", marginBottom: t.admin_note?12:0 }}>{t.message}</p>
                      {t.admin_note && (
                        <div style={{ background:"var(--green-dim)", border:"1px solid rgba(74,222,128,0.15)", borderRadius:8, padding:"10px 14px" }}>
                          <p style={{ fontSize:11, fontWeight:700, color:"var(--green-light)", marginBottom:4 }}>Admin Response</p>
                          <p style={{ fontSize:13, color:"var(--text)" }}>{t.admin_note}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
