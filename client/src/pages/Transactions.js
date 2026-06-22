import React, { useState, useEffect, useCallback } from "react";
import api from "../api";
import {
  ArrowLeftRight, Send, Receipt, RefreshCw,
  Search, Filter, ChevronDown, ChevronUp,
  CheckCircle, Clock, XCircle, AlertCircle,
  Download
} from "lucide-react";
import "./Transactions.css";

// ── Helpers ──────────────────────────────────────────────────────────────────
const TYPE_META = {
  convert:    { label: "Crypto Convert", Icon: ArrowLeftRight, color: "purple" },
  transfer:   { label: "Bank Transfer",  Icon: Send,           color: "blue"   },
  bill:       { label: "Bill Payment",   Icon: Receipt,        color: "gold"   },
  deposit:    { label: "Deposit",        Icon: ArrowLeftRight, color: "green"  },
  withdrawal: { label: "Withdrawal",     Icon: Send,           color: "red"    },
};

const STATUS_META = {
  completed:  { label: "Completed",  Icon: CheckCircle,  color: "green"  },
  pending:    { label: "Pending",    Icon: Clock,        color: "gold"   },
  processing: { label: "Processing", Icon: Clock,        color: "blue"   },
  failed:     { label: "Failed",     Icon: XCircle,      color: "red"    },
  reversed:   { label: "Reversed",   Icon: AlertCircle,  color: "orange" },
};

const fmt = (n) => n ? `₦${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—";

const fmtDate = (d) => {
  const date = new Date(d);
  return date.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtTime = (d) => {
  return new Date(d).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" });
};

// ── Transaction row ───────────────────────────────────────────────────────────
function TxRow({ tx, onClick, isOpen }) {
  const type   = TYPE_META[tx.type]   || { label: tx.type,   Icon: ArrowLeftRight, color: "green" };
  const status = STATUS_META[tx.status] || { label: tx.status, Icon: Clock,          color: "gold"  };
  const meta   = tx.metadata ? (typeof tx.metadata === "string" ? JSON.parse(tx.metadata) : tx.metadata) : {};

  return (
    <div className={`tx-row ${isOpen ? "open" : ""}`}>
      {/* Main row */}
      <button className="tx-row-main" onClick={onClick}>
        <div className={`tx-icon tx-icon-${type.color}`}>
          <type.Icon size={16} />
        </div>

        <div className="tx-info">
          <p className="tx-label">{type.label}</p>
          <p className="tx-sub">
            {tx.type === "bill"     && meta.serviceType ? `${meta.provider || ""} ${meta.serviceType}` : ""}
            {tx.type === "transfer" && meta.accountNumber ? `→ ${meta.bankName || ""} ${meta.accountNumber}` : ""}
            {tx.type === "convert"  && tx.coin ? `${tx.amount_crypto} ${tx.coin}` : ""}
            {!meta.serviceType && !meta.accountNumber && !tx.coin ? tx.description || tx.reference : ""}
          </p>
        </div>

        <div className="tx-right">
          <p className={`tx-amount ${tx.type === "deposit" ? "positive" : ""}`}>
            {tx.type === "deposit" ? "+" : ""}{fmt(tx.net_amount || tx.amount_naira)}
          </p>
          <span className={`tx-status tx-status-${status.color}`}>
            <status.Icon size={10} /> {status.label}
          </span>
        </div>

        <div className="tx-date">
          <p>{fmtDate(tx.created_at)}</p>
          <p className="tx-time">{fmtTime(tx.created_at)}</p>
        </div>

        <div className="tx-chevron">
          {isOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
      </button>

      {/* Expanded detail */}
      {isOpen && (
        <div className="tx-detail anim-fade">
          <div className="tx-detail-grid">
            <div className="tx-detail-col">
              <p className="tx-detail-label">Reference</p>
              <p className="tx-detail-val mono">{tx.reference}</p>
            </div>
            {tx.external_ref && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Provider Ref</p>
                <p className="tx-detail-val mono">{tx.external_ref}</p>
              </div>
            )}
            {tx.amount_naira && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Gross Amount</p>
                <p className="tx-detail-val">{fmt(tx.amount_naira)}</p>
              </div>
            )}
            {tx.fee > 0 && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Fee</p>
                <p className="tx-detail-val">{fmt(tx.fee)}</p>
              </div>
            )}
            {tx.net_amount && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Net Amount</p>
                <p className="tx-detail-val green">{fmt(tx.net_amount)}</p>
              </div>
            )}
            {tx.coin && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Crypto</p>
                <p className="tx-detail-val">{tx.amount_crypto} {tx.coin}</p>
              </div>
            )}
            {tx.rate_used && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Rate Used</p>
                <p className="tx-detail-val">₦{Number(tx.rate_used).toLocaleString()}</p>
              </div>
            )}
            {meta.bankName && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Bank</p>
                <p className="tx-detail-val">{meta.bankName}</p>
              </div>
            )}
            {meta.accountNumber && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Account</p>
                <p className="tx-detail-val mono">{meta.accountNumber}</p>
              </div>
            )}
            {meta.token && (
              <div className="tx-detail-col">
                <p className="tx-detail-label">Token / PIN</p>
                <p className="tx-detail-val green mono">{meta.token}</p>
              </div>
            )}
            <div className="tx-detail-col">
              <p className="tx-detail-label">Date & Time</p>
              <p className="tx-detail-val">{fmtDate(tx.created_at)} at {fmtTime(tx.created_at)}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [total, setTotal]     = useState(0);
  const [page, setPage]       = useState(1);
  const [loading, setLoading] = useState(true);
  const [openId, setOpenId]   = useState(null);

  // Filters
  const [search, setSearch]     = useState("");
  const [typeFilter, setType]   = useState("");
  const [statusFilter, setStatus] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Summary stats
  const [stats, setStats] = useState(null);

  const LIMIT = 15;

  const load = useCallback(async (p = 1, reset = false) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: p, limit: LIMIT });
      if (typeFilter)   params.append("type", typeFilter);
      if (statusFilter) params.append("status", statusFilter);

      const { data } = await api.get(`/api/user/transactions?${params}`);
      setTransactions(prev => reset ? data.transactions : [...prev, ...data.transactions]);
      setTotal(data.total);
      setPage(p);
    } catch {}
    setLoading(false);
  }, [typeFilter, statusFilter]);

  // Load stats once
  useEffect(() => {
    api.get("/api/user/transactions?limit=1000&page=1")
      .then(({ data }) => {
        const txs = data.transactions || [];
        const s = {
          total:      txs.length,
          completed:  txs.filter(t => t.status === "completed").length,
          pending:    txs.filter(t => t.status === "pending" || t.status === "processing").length,
          totalSpent: txs.filter(t => t.status === "completed").reduce((a, t) => a + parseFloat(t.net_amount || 0), 0),
        };
        setStats(s);
      })
      .catch(() => {});
  }, []);

  useEffect(() => { load(1, true); }, [load]);

  const filtered = transactions.filter(tx => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (
      tx.reference?.toLowerCase().includes(s) ||
      tx.type?.toLowerCase().includes(s) ||
      tx.description?.toLowerCase().includes(s) ||
      tx.coin?.toLowerCase().includes(s)
    );
  });

  const hasMore = transactions.length < total;

  // Export as CSV
  const exportCSV = () => {
    const headers = ["Date","Type","Status","Amount (₦)","Fee (₦)","Net (₦)","Reference","Description"];
    const rows = transactions.map(tx => [
      new Date(tx.created_at).toLocaleString("en-NG"),
      tx.type,
      tx.status,
      tx.amount_naira || "",
      tx.fee || 0,
      tx.net_amount || "",
      tx.reference,
      tx.description || "",
    ]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href = url; a.download = "monexa-transactions.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="txpage anim-up">
      <div className="txpage-head">
        <div>
          <h1 className="page-title">Transaction History</h1>
          <p className="page-sub">All your Monexa activity in one place</p>
        </div>
        <button className="btn btn-outline" onClick={exportCSV} title="Export as CSV">
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* Stats strip */}
      {stats && (
        <div className="tx-stats">
          {[
            { label: "Total Transactions", value: stats.total },
            { label: "Completed",          value: stats.completed,                 color: "green"  },
            { label: "Pending",            value: stats.pending,                   color: "gold"   },
            { label: "Total Processed",    value: fmt(stats.totalSpent),           color: "purple" },
          ].map(s => (
            <div key={s.label} className="tx-stat-item">
              <p className={`tx-stat-val ${s.color ? `tx-stat-${s.color}` : ""}`}>{s.value}</p>
              <p className="tx-stat-label">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Search + filter bar */}
      <div className="tx-toolbar">
        <div className="tx-search-wrap">
          <Search size={14} className="tx-search-icon" />
          <input className="input" style={{ paddingLeft: 36 }}
            placeholder="Search by reference, type, coin…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button className={`btn btn-outline ${showFilters ? "active-filter" : ""}`}
          onClick={() => setShowFilters(f => !f)}>
          <Filter size={14} /> Filters {(typeFilter || statusFilter) ? "●" : ""}
        </button>
      </div>

      {/* Filter dropdowns */}
      {showFilters && (
        <div className="tx-filters anim-fade">
          <div className="tx-filter-group">
            <label className="label">Type</label>
            <select className="input" value={typeFilter}
              onChange={e => { setType(e.target.value); load(1, true); }}>
              <option value="">All Types</option>
              <option value="convert">Crypto Convert</option>
              <option value="transfer">Bank Transfer</option>
              <option value="bill">Bill Payment</option>
              <option value="deposit">Deposit</option>
            </select>
          </div>
          <div className="tx-filter-group">
            <label className="label">Status</label>
            <select className="input" value={statusFilter}
              onChange={e => { setStatus(e.target.value); load(1, true); }}>
              <option value="">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          {(typeFilter || statusFilter) && (
            <button className="btn btn-outline" style={{ alignSelf:"flex-end" }}
              onClick={() => { setType(""); setStatus(""); load(1, true); }}>
              Clear Filters
            </button>
          )}
        </div>
      )}

      {/* Transaction list */}
      <div className="tx-list">
        {loading && transactions.length === 0 ? (
          // Skeleton loading
          [1,2,3,4,5].map(i => (
            <div key={i} className="tx-skeleton skeleton" />
          ))
        ) : filtered.length === 0 ? (
          <div className="tx-empty">
            <div className="tx-empty-icon">📭</div>
            <p className="tx-empty-title">No transactions yet</p>
            <p className="tx-empty-sub">
              {search || typeFilter || statusFilter
                ? "No transactions match your filters."
                : "Your transaction history will appear here after your first activity."}
            </p>
          </div>
        ) : (
          <>
            {/* Group by date */}
            {groupByDate(filtered).map(([date, txs]) => (
              <div key={date} className="tx-date-group">
                <p className="tx-date-label">{date}</p>
                {txs.map(tx => (
                  <TxRow key={tx.id} tx={tx}
                    isOpen={openId === tx.id}
                    onClick={() => setOpenId(openId === tx.id ? null : tx.id)} />
                ))}
              </div>
            ))}

            {/* Load more */}
            {hasMore && (
              <button className="btn btn-outline btn-full load-more-btn"
                onClick={() => load(page + 1)} disabled={loading}>
                {loading
                  ? <><RefreshCw size={14} className="spin-icon" /> Loading…</>
                  : `Load More (${total - transactions.length} remaining)`}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Group transactions by date string
function groupByDate(txs) {
  const groups = {};
  txs.forEach(tx => {
    const d = new Date(tx.created_at);
    const today     = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);

    let label;
    if (d.toDateString() === today.toDateString())         label = "Today";
    else if (d.toDateString() === yesterday.toDateString()) label = "Yesterday";
    else label = d.toLocaleDateString("en-NG", { weekday:"long", day:"2-digit", month:"long", year:"numeric" });

    if (!groups[label]) groups[label] = [];
    groups[label].push(tx);
  });
  return Object.entries(groups);
}
