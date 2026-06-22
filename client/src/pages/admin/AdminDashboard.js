import React, { useEffect, useState } from "react";
import { Users, ArrowLeftRight, Wallet, MessageSquare, TrendingUp, Clock, CheckCircle, XCircle } from "lucide-react";
import api from "../../api";
import "./Admin.css";

const fmt = n => n ? `₦${Number(n).toLocaleString(undefined,{maximumFractionDigits:0})}` : "₦0";
const fmtDate = d => new Date(d).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"});

const STATUS_COLOR = { completed:"green", pending:"gold", processing:"blue", failed:"red" };

export default function AdminDashboard() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get("/api/admin/dashboard")
      .then(r => { setData(r.data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  if (loading) return (
    <div>
      <div className="admin-stats">
        {[1,2,3,4].map(i => <div key={i} className="skeleton" style={{height:100,borderRadius:14}} />)}
      </div>
    </div>
  );

  if (!data) return <p style={{color:"var(--text-muted)"}}>Failed to load dashboard.</p>;

  const { users, transactions, wallets, recentTransactions, recentUsers } = data;

  const STATS = [
    { label:"Total Users",       val: users.total,          sub:`${users.new_this_week} new this week`,    Icon:Users,          color:"#c084fc", bg:"rgba(168,85,247,0.1)" },
    { label:"Total Transactions",val: transactions.total,   sub:`${transactions.last_24h} in last 24h`,   Icon:ArrowLeftRight, color:"#60a5fa", bg:"rgba(59,130,246,0.1)" },
    { label:"Total Volume",      val: fmt(transactions.total_volume), sub:`${transactions.completed} completed`, Icon:TrendingUp, color:"var(--green-light)", bg:"var(--green-dim)" },
    { label:"Total Wallet Funds",val: fmt(wallets.total_balance), sub:`${wallets.funded_wallets} funded wallets`, Icon:Wallet, color:"var(--gold-light)", bg:"var(--gold-dim)" },
  ];

  return (
    <div className="anim-up">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Dashboard</h1>
          <p className="admin-page-sub">Platform overview at a glance</p>
        </div>
      </div>

      {/* Stat cards */}
      <div className="admin-stats">
        {STATS.map(s => (
          <div key={s.label} className="admin-stat-card">
            <div className="admin-stat-icon" style={{ background:s.bg }}>
              <s.Icon size={18} style={{ color:s.color }} />
            </div>
            <p className="admin-stat-val">{s.val}</p>
            <p className="admin-stat-label">{s.label}</p>
            <p className="admin-stat-sub">{s.sub}</p>
          </div>
        ))}
      </div>

      {/* Quick status row */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(140px,1fr))", gap:10, marginBottom:28 }}>
        {[
          { label:"Completed", val:transactions.completed,  Icon:CheckCircle, color:"var(--green-light)" },
          { label:"Pending",   val:transactions.pending,    Icon:Clock,       color:"var(--gold-light)"  },
          { label:"Failed",    val:transactions.failed,     Icon:XCircle,     color:"#f87171"            },
          { label:"Verified Users", val:users.verified,     Icon:Users,       color:"var(--green-light)" },
          { label:"Active Users",   val:users.active,       Icon:Users,       color:"#60a5fa"            },
        ].map(s => (
          <div key={s.label} className="card card-sm" style={{ display:"flex", alignItems:"center", gap:10 }}>
            <s.Icon size={16} style={{ color:s.color, flexShrink:0 }} />
            <div>
              <p style={{ fontFamily:"var(--font-head)", fontSize:18, fontWeight:800, color:s.color }}>{s.val}</p>
              <p style={{ fontSize:11, color:"var(--text-muted)" }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        {/* Recent transactions */}
        <div>
          <p className="admin-section-title"><ArrowLeftRight size={16} /> Recent Transactions</p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>User</th><th>Type</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
              <tbody>
                {recentTransactions.map(tx => (
                  <tr key={tx.id}>
                    <td><p style={{fontSize:12,fontWeight:600}}>{tx.full_name}</p><p style={{fontSize:11,color:"var(--text-dim)"}}>{tx.email}</p></td>
                    <td><span style={{textTransform:"capitalize"}}>{tx.type}</span></td>
                    <td style={{fontWeight:600}}>{fmt(tx.net_amount||tx.amount_naira)}</td>
                    <td><span className={`badge badge-${STATUS_COLOR[tx.status]||"green"}`} style={{fontSize:10}}>{tx.status}</span></td>
                    <td style={{fontSize:11,color:"var(--text-muted)"}}>{fmtDate(tx.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent users */}
        <div>
          <p className="admin-section-title"><Users size={16} /> Recent Users</p>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Name</th><th>Email</th><th>Verified</th><th>Joined</th></tr></thead>
              <tbody>
                {recentUsers.map(u => (
                  <tr key={u.id}>
                    <td style={{fontWeight:600}}>{u.full_name}</td>
                    <td style={{fontSize:12,color:"var(--text-muted)"}}>{u.email}</td>
                    <td>
                      <span className={`badge ${u.is_verified?"badge-active":"badge-inactive"}`} style={{fontSize:10}}>
                        {u.is_verified?"Verified":"Pending"}
                      </span>
                    </td>
                    <td style={{fontSize:11,color:"var(--text-muted)"}}>{fmtDate(u.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
