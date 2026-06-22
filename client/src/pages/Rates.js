import React, { useState, useEffect } from "react";
import api from "../api";
import { RefreshCw, TrendingUp, TrendingDown } from "lucide-react";
import "./Rates.css";

export default function Rates() {
  const [rates, setRates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(null);

  const fetchRates = () => {
    setLoading(true);
    api.get("/api/rates").then(r => {
      setRates(r.data.rates);
      setLastUpdate(new Date(r.data.updatedAt));
      setLoading(false);
    }).catch(() => setLoading(false));
  };

  useEffect(() => {
    fetchRates();
    const id = setInterval(fetchRates, 30000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="rates-page anim-up">
      <div className="rates-head">
        <div>
          <h1 className="page-title">Live Rates</h1>
          {lastUpdate && <p className="page-sub">Updated {lastUpdate.toLocaleTimeString()} · refreshes every 30s</p>}
        </div>
        <button className="btn btn-outline" onClick={fetchRates} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spin-icon" : ""} /> Refresh
        </button>
      </div>

      <div className="rates-table-wrap card">
        <table className="rates-table">
          <thead>
            <tr>
              <th>Coin</th>
              <th>Rate (₦)</th>
              <th>USD Price</th>
              <th>24h Change</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading
              ? [1,2,3,4,5,6,7].map(i => (
                  <tr key={i}><td colSpan={5}><div className="skeleton" style={{height:32,borderRadius:6}} /></td></tr>
                ))
              : rates.map(r => {
                  const up = parseFloat(r.change) >= 0;
                  return (
                    <tr key={r.coin}>
                      <td><span className="coin-tag">{r.coin}</span></td>
                      <td><strong>₦{Number(r.naira).toLocaleString()}</strong></td>
                      <td className="td-muted">${Number(r.usd).toLocaleString()}</td>
                      <td>
                        <span className={`change-badge ${up ? "up" : "down"}`}>
                          {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {up ? "+" : ""}{r.change}%
                        </span>
                      </td>
                      <td>
                        <a href="/convert" className="btn btn-outline" style={{padding:"6px 14px",fontSize:12}}>Convert</a>
                      </td>
                    </tr>
                  );
                })
            }
          </tbody>
        </table>
      </div>

      <p className="rates-disclaimer">Rates are indicative and updated every 30 seconds. Final conversion rates may vary slightly at time of transaction.</p>
    </div>
  );
}
