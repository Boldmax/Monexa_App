import React, { useState, useEffect, useCallback } from "react";
import { Search, RefreshCw, Filter } from "lucide-react";
import api from "../../api";
import "./Admin.css";

const fmt    = n => n ? `₦${Number(n).toLocaleString(undefined,{maximumFractionDigits:0})}` : "—";
const fmtDate= d => new Date(d).toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"});
const STATUS_COLOR = { completed:"active", pending:"progress", processing:"open", failed:"inactive", reversed:"inactive" };

export default function AdminTransactions() {
  const [txs, setTxs]         = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState("");
  const [typeFilter, setType]   = useState("");
  const [statusFilter, setStatus] = useState("");

  const load = useCallback(async (p=1, reset=false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page:p, limit:20 });
      if (search)       params.append("search", search);
      if (typeFilter)   params.append("type",   typeFilter);
      if (statusFilter) params.append("status", statusFilter);
      const { data } = await api.get(`/api/admin/transactions?${params}`);
      setTxs(prev => reset ? data.transactions : [...prev, ...data.transactions]);
      setTotal(data.total);
      setPage(p);
    } catch {}
    setLoading(false);
  }, [search, typeFilter, statusFilter]);

  useEffect(() => { load(1, true); }, [load]);

  return (
    <div className="anim-up">
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">All Transactions</h1>
          <p className="admin-page-sub">{total} total transactions</p>
        </div>
      </div>

      <div className="admin-toolbar">
        <div style={{ position:"relative", flex:1, maxWidth:300 }}>
          <Search size={14} style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"var(--text-dim)", pointerEvents:"none" }} />
          <input className="input" style={{ paddingLeft:36 }} placeholder="Search reference, user…"
            value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key==="Enter" && load(1,true)} />
        </div>
        <select className="input" style={{ width:140 }} value={typeFilter} onChange={e => setType(e.target.value)}>
          <option value="">All Types</option>
          <option value="convert">Convert</option>
          <option value="transfer">Transfer</option>
          <option value="bill">Bill</option>
          <option value="deposit">Deposit</option>
        </select>
        <select className="input" style={{ width:140 }} value={statusFilter} onChange={e => setStatus(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="pending">Pending</option>
          <option value="processing">Processing</option>
          <option value="failed">Failed</option>
        </select>
        <button className="btn btn-outline" onClick={() => load(1,true)} disabled={loading}>
          <Filter size={13} /> Filter
        </button>
      </div>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr><th>User</th><th>Type</th><th>Amount</th><th>Fee</th><th>Net</th><th>Status</th><th>Date</th><th>Reference</th></tr>
          </thead>
          <tbody>
            {loading && txs.length===0
              ? [1,2,3,4,5].map(i => <tr key={i}><td colSpan={8}><div className="skeleton" style={{height:28,borderRadius:6}} /></td></tr>)
              : txs.map(tx => (
                <tr key={tx.id}>
                  <td>
                    <p style={{fontWeight:600,fontSize:12}}>{tx.full_name}</p>
                    <p style={{fontSize:11,color:"var(--text-dim)"}}>{tx.email}</p>
                  </td>
                  <td><span style={{textTransform:"capitalize",fontSize:12}}>{tx.type}</span></td>
                  <td style={{fontWeight:600,fontSize:12}}>{fmt(tx.amount_naira)}</td>
                  <td style={{fontSize:12,color:"var(--text-muted)"}}>{fmt(tx.fee)}</td>
                  <td style={{fontWeight:700,fontSize:12,color:"var(--green-light)"}}>{fmt(tx.net_amount)}</td>
                  <td>
                    <span className={`badge badge-${STATUS_COLOR[tx.status]||"open"}`} style={{fontSize:10}}>
                      {tx.status}
                    </span>
                  </td>
                  <td style={{fontSize:11,color:"var(--text-muted)"}}>{fmtDate(tx.created_at)}</td>
                  <td style={{fontFamily:"monospace",fontSize:10,color:"var(--text-dim)"}}>{tx.reference}</td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      {txs.length < total && (
        <button className="btn btn-outline btn-full" style={{marginTop:12}} onClick={() => load(page+1)} disabled={loading}>
          {loading ? <><RefreshCw size={13} className="spin-icon"/> Loading…</> : `Load More (${total-txs.length} remaining)`}
        </button>
      )}
    </div>
  );
}
