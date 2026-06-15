import { useState, useRef, useEffect } from "react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";

const PAIRS = [
  // Forex Majors
  "EUR/USD","GBP/USD","USD/JPY","USD/CHF","AUD/USD","USD/CAD","NZD/USD",
  // Forex Minors
  "EUR/GBP","EUR/JPY","GBP/JPY","EUR/AUD","EUR/CAD","GBP/AUD","GBP/CAD",
  "AUD/JPY","CHF/JPY",
  // Forex Exotics
  "USD/ZAR","USD/NGN","USD/MXN","USD/TRY","USD/SGD","EUR/TRY","GBP/ZAR",
  // Metals
  "XAU/USD","XAG/USD",
  // Crypto vs USD
  "BTC/USD","ETH/USD","BNB/USD","SOL/USD","XRP/USD","ADA/USD","DOGE/USD",
  "AVAX/USD","DOT/USD","MATIC/USD","LTC/USD","LINK/USD","UNI/USD","ATOM/USD",
  // Crypto vs BTC
  "ETH/BTC","BNB/BTC","SOL/BTC","XRP/BTC","ADA/BTC","LTC/BTC",
  // Crypto vs USDT
  "BTC/USDT","ETH/USDT","BNB/USDT","SOL/USDT","XRP/USDT",
];

const SESSIONS = ["London","New York","Tokyo","Sydney","London/NY Overlap"];
const SETUPS = ["Breakout","Reversal","Trend Follow","Scalp","Range","News Play","Other"];
const TIMEFRAMES = ["M1","M5","M15","M30","H1","H4","D1","W1","MN"];
const OUTCOMES = ["Win","Loss","Breakeven"];

const emptyTrade = {
  id: null, date: "", pair: "EUR/USD", direction: "BUY",
  session: "London", setup: "Trend Follow", timeframe: "H1", entry: "", sl: "", tp: "",
  lots: "", outcome: "Win", pnl: "", notes: "", image: null,
};

const formatCurrency = (v) => {
  const n = parseFloat(v);
  if (isNaN(n)) return "—";
  return (n >= 0 ? "+" : "") + "$" + Math.abs(n).toFixed(2);
};

const riskReward = (entry, sl, tp) => {
  const e = parseFloat(entry), s = parseFloat(sl), t = parseFloat(tp);
  if (!e || !s || !t) return null;
  const risk = Math.abs(e - s), reward = Math.abs(t - e);
  if (!risk) return null;
  return (reward / risk).toFixed(2);
};

// Styles
const inputStyle = { width: "100%", background: "#060c19", border: "1px solid #1e2d4a", borderRadius: 8, color: "#e2f0ff", padding: "10px 12px", fontSize: 14, outline: "none", boxSizing: "border-box", fontFamily: "inherit" };
const selStyle = { background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 8, color: "#e2f0ff", padding: "8px 12px", fontSize: 13, outline: "none" };
const td = { padding: "12px", color: "#c3d5ed", whiteSpace: "nowrap" };
const miniBtn = (bg, color) => ({ background: bg, color, border: `1px solid ${color}22`, borderRadius: 7, padding: "6px 14px", fontSize: 12, fontWeight: 600, cursor: "pointer" });

const Field = ({ label, children, required }) => (
  <div>
    <label style={{ display: "block", color: "#7b93b8", fontSize: 12, fontWeight: 600, marginBottom: 6, letterSpacing: 0.3 }}>
      {label}{required && <span style={{ color: "#f87171", marginLeft: 3 }}>*</span>}
    </label>
    {children}
  </div>
);

export default function App() {
  const [trades, setTrades] = useState(() => {
    try { return JSON.parse(localStorage.getItem("fx_trades") || "[]"); } catch { return []; }
  });
  const [view, setView] = useState("dashboard");
  const [form, setForm] = useState({ ...emptyTrade });
  const [editing, setEditing] = useState(null);
  const [selected, setSelected] = useState(null);
  const [filterPair, setFilterPair] = useState("All");
  const [filterOutcome, setFilterOutcome] = useState("All");
  const fileRef = useRef();

  useEffect(() => {
    try { localStorage.setItem("fx_trades", JSON.stringify(trades)); } catch {}
  }, [trades]);

  const saveTrade = () => {
    if (!form.date || !form.entry) return;
    if (editing !== null) {
      setTrades(t => t.map((tr, i) => i === editing ? { ...form, id: tr.id } : tr));
      setEditing(null);
    } else {
      setTrades(t => [...t, { ...form, id: Date.now() }]);
    }
    setForm({ ...emptyTrade });
    setView("log");
  };

  const deleteTrade = (idx) => {
    setTrades(t => t.filter((_, i) => i !== idx));
    setView("log");
  };

  const startEdit = (trade, idx) => {
    setForm({ ...trade });
    setEditing(idx);
    setView("new");
  };

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setForm(f => ({ ...f, image: ev.target.result }));
    reader.readAsDataURL(file);
  };

  // CSV Export
  const exportCSV = () => {
    const headers = ["Date","Pair","Direction","Session","Setup","Timeframe","Entry","SL","TP","RR","Lots","P&L","Outcome","Notes"];
    const rows = trades.map(t => {
      const rr = riskReward(t.entry, t.sl, t.tp);
      return [t.date, t.pair, t.direction, t.session, t.setup, t.timeframe, t.entry, t.sl, t.tp, rr ? `1:${rr}` : "", t.lots, t.pnl, t.outcome, `"${(t.notes || "").replace(/"/g, "'")}"`].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "fx-journal.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = trades.filter(t =>
    (filterPair === "All" || t.pair === filterPair) &&
    (filterOutcome === "All" || t.outcome === filterOutcome)
  );

  const wins = trades.filter(t => t.outcome === "Win").length;
  const losses = trades.filter(t => t.outcome === "Loss").length;
  const winRate = trades.length ? ((wins / trades.length) * 100).toFixed(1) : 0;
  const totalPnl = trades.reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0);
  const avgWin = wins ? (trades.filter(t => t.outcome === "Win").reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0) / wins) : 0;
  const avgLoss = losses ? (trades.filter(t => t.outcome === "Loss").reduce((s, t) => s + (parseFloat(t.pnl) || 0), 0) / losses) : 0;
  const profitFactor = losses && avgLoss ? Math.abs((avgWin * wins) / (avgLoss * losses)).toFixed(2) : "—";

  let cum = 0;
  const cumData = [...trades]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((t, i) => { cum += parseFloat(t.pnl) || 0; return { name: `T${i + 1}`, pnl: +cum.toFixed(2) }; });

  const pairMap = {};
  trades.forEach(t => {
    if (!pairMap[t.pair]) pairMap[t.pair] = 0;
    pairMap[t.pair] += parseFloat(t.pnl) || 0;
  });
  const pairData = Object.entries(pairMap).map(([pair, pnl]) => ({ pair, pnl: +pnl.toFixed(2) })).sort((a, b) => b.pnl - a.pnl);

  const outcomeData = [
    { name: "Win", count: wins },
    { name: "Loss", count: losses },
    { name: "BE", count: trades.filter(t => t.outcome === "Breakeven").length },
  ];

  const Nav = () => (
    <nav style={{ background: "#0a0f1e", borderBottom: "1px solid #1e2d4a", padding: "0 24px", display: "flex", alignItems: "center", gap: 0, height: 56, position: "sticky", top: 0, zIndex: 100 }}>
      <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18, color: "#e2f0ff", marginRight: "auto", letterSpacing: "-0.5px" }}>
        <span style={{ color: "#3b82f6" }}>FX</span>Journal
      </span>
      {[["dashboard","Dashboard"],["log","Trade Log"],["new","+ New Trade"]].map(([k, label]) => (
        <button key={k} onClick={() => { setView(k); if (k === "new") { setForm({ ...emptyTrade }); setEditing(null); } }}
          style={{ background: view === k ? "#1e2d4a" : "none", border: "none", color: view === k ? "#60a5fa" : "#7b93b8", fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 14, padding: "8px 16px", borderRadius: 8, cursor: "pointer", marginLeft: 4, transition: "all 0.15s" }}>
          {label}
        </button>
      ))}
    </nav>
  );

  const StatCard = ({ label, value, color }) => (
    <div style={{ background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 12, padding: "20px 24px", flex: 1, minWidth: 140 }}>
      <div style={{ color: "#7b93b8", fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 }}>{label}</div>
      <div style={{ color: color || "#e2f0ff", fontSize: 28, fontWeight: 700, fontFamily: "'Space Grotesk', sans-serif", letterSpacing: "-1px" }}>{value}</div>
    </div>
  );

  const Dashboard = () => (
    <div style={{ padding: "28px 24px", maxWidth: 1100, margin: "0 auto" }}>
      <h2 style={{ color: "#e2f0ff", fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, marginBottom: 20 }}>Overview</h2>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
        <StatCard label="Total Trades" value={trades.length} />
        <StatCard label="Win Rate" value={`${winRate}%`} color={parseFloat(winRate) >= 50 ? "#34d399" : "#f87171"} />
        <StatCard label="Net P&L" value={formatCurrency(totalPnl)} color={totalPnl >= 0 ? "#34d399" : "#f87171"} />
        <StatCard label="Profit Factor" value={profitFactor} />
        <StatCard label="Avg Win" value={formatCurrency(avgWin)} color="#34d399" />
        <StatCard label="Avg Loss" value={formatCurrency(avgLoss)} color="#f87171" />
      </div>

      {trades.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: "#4b6080" }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📈</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: "#7b93b8" }}>No trades yet</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>Log your first trade to see analytics here</div>
          <button onClick={() => setView("new")} style={{ marginTop: 20, background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8, padding: "10px 24px", fontWeight: 600, cursor: "pointer", fontSize: 14 }}>+ Add Trade</button>
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          <div style={{ background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 }}>
            <div style={{ color: "#7b93b8", fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", marginBottom: 16 }}>Cumulative P&L</div>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={cumData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                <XAxis dataKey="name" stroke="#4b6080" tick={{ fontSize: 11 }} />
                <YAxis stroke="#4b6080" tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "#0a0f1e", border: "1px solid #1e2d4a", borderRadius: 8, color: "#e2f0ff" }} formatter={(v) => [formatCurrency(v), "P&L"]} />
                <ReferenceLine y={0} stroke="#4b6080" strokeDasharray="4 4" />
                <Line type="monotone" dataKey="pnl" stroke="#3b82f6" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "#3b82f6" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div style={{ background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20 }}>
            <div style={{ color: "#7b93b8", fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", marginBottom: 16 }}>Win / Loss / BE</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={outcomeData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" />
                <XAxis dataKey="name" stroke="#4b6080" tick={{ fontSize: 11 }} />
                <YAxis stroke="#4b6080" tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "#0a0f1e", border: "1px solid #1e2d4a", borderRadius: 8, color: "#e2f0ff" }} />
                <Bar dataKey="count" radius={[4,4,0,0]}>
                  {outcomeData.map((entry, index) => (
                    <rect key={index} fill={entry.name === "Win" ? "#34d399" : entry.name === "Loss" ? "#f87171" : "#fbbf24"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div style={{ background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 12, padding: 20, gridColumn: "1 / -1" }}>
            <div style={{ color: "#7b93b8", fontSize: 12, fontWeight: 600, letterSpacing: 1, textTransform: "uppercase", marginBottom: 16 }}>P&L by Pair</div>
            <ResponsiveContainer width="100%" height={Math.max(200, pairData.length * 36)}>
              <BarChart data={pairData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#1e2d4a" horizontal={false} />
                <XAxis type="number" stroke="#4b6080" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="pair" stroke="#4b6080" tick={{ fontSize: 11 }} width={90} />
                <Tooltip contentStyle={{ background: "#0a0f1e", border: "1px solid #1e2d4a", borderRadius: 8, color: "#e2f0ff" }} formatter={(v) => [formatCurrency(v), "P&L"]} />
                <ReferenceLine x={0} stroke="#4b6080" strokeDasharray="4 4" />
                <Bar dataKey="pnl" radius={[0,4,4,0]} fill="#3b82f6" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );

  const TradeLog = () => (
    <div style={{ padding: "28px 24px", maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20, flexWrap: "wrap" }}>
        <h2 style={{ color: "#e2f0ff", fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, margin: 0, marginRight: "auto" }}>Trade Log</h2>
        <select value={filterPair} onChange={e => setFilterPair(e.target.value)} style={selStyle}>
          <option value="All">All Pairs</option>
          {PAIRS.map(p => <option key={p}>{p}</option>)}
        </select>
        <select value={filterOutcome} onChange={e => setFilterOutcome(e.target.value)} style={selStyle}>
          <option value="All">All Outcomes</option>
          {OUTCOMES.map(o => <option key={o}>{o}</option>)}
        </select>
        <button onClick={exportCSV} style={{ ...miniBtn("#0d1526","#34d399"), padding: "8px 16px", fontSize: 13 }}>⬇ Export CSV</button>
      </div>

      {filtered.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: "#4b6080" }}>
          <div style={{ fontSize: 13 }}>No trades match your filters</div>
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: "1px solid #1e2d4a" }}>
                {["Date","Pair","Dir","Session","Setup","TF","Entry","SL","TP","RR","Lots","P&L","Outcome",""].map(h => (
                  <th key={h} style={{ color: "#7b93b8", fontWeight: 600, textAlign: "left", padding: "10px 12px", whiteSpace: "nowrap", fontSize: 11, textTransform: "uppercase", letterSpacing: 0.5 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => {
                const realIdx = trades.indexOf(t);
                const rr = riskReward(t.entry, t.sl, t.tp);
                const pnlVal = parseFloat(t.pnl);
                return (
                  <tr key={t.id} style={{ borderBottom: "1px solid #0d1526", cursor: "pointer" }}
                    onMouseEnter={e => e.currentTarget.style.background = "#0d1526"}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                    onClick={() => { setSelected({ trade: t, idx: realIdx }); setView("detail"); }}>
                    <td style={td}>{t.date}</td>
                    <td style={{ ...td, fontWeight: 600, color: "#60a5fa" }}>{t.pair}</td>
                    <td style={{ ...td, color: t.direction === "BUY" ? "#34d399" : "#f87171", fontWeight: 700 }}>{t.direction}</td>
                    <td style={td}>{t.session}</td>
                    <td style={td}>{t.setup}</td>
                    <td style={{ ...td, color: "#fbbf24", fontWeight: 600 }}>{t.timeframe || "—"}</td>
                    <td style={td}>{t.entry}</td>
                    <td style={td}>{t.sl}</td>
                    <td style={td}>{t.tp}</td>
                    <td style={{ ...td, color: "#fbbf24" }}>{rr ? `1:${rr}` : "—"}</td>
                    <td style={td}>{t.lots}</td>
                    <td style={{ ...td, color: pnlVal >= 0 ? "#34d399" : "#f87171", fontWeight: 600 }}>{formatCurrency(t.pnl)}</td>
                    <td><span style={{ background: t.outcome === "Win" ? "#064e3b" : t.outcome === "Loss" ? "#450a0a" : "#422006", color: t.outcome === "Win" ? "#34d399" : t.outcome === "Loss" ? "#f87171" : "#fbbf24", borderRadius: 6, padding: "2px 8px", fontSize: 11, fontWeight: 700 }}>{t.outcome}</span></td>
                    <td style={td}>
                      <button onClick={e => { e.stopPropagation(); startEdit(t, realIdx); }} style={miniBtn("#1e2d4a","#93c5fd")}>Edit</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const TradeForm = () => {
    const rr = riskReward(form.entry, form.sl, form.tp);
    return (
      <div style={{ padding: "28px 24px", maxWidth: 720, margin: "0 auto" }}>
        <h2 style={{ color: "#e2f0ff", fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 22, marginBottom: 24 }}>
          {editing !== null ? "Edit Trade" : "Log New Trade"}
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
          <Field label="Date" required>
            <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={inputStyle} />
          </Field>
          <Field label="Pair" required>
            <select value={form.pair} onChange={e => setForm(f => ({ ...f, pair: e.target.value }))} style={inputStyle}>
              {PAIRS.map(p => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Direction">
            <div style={{ display: "flex", gap: 8 }}>
              {["BUY","SELL"].map(d => (
                <button key={d} onClick={() => setForm(f => ({ ...f, direction: d }))}
                  style={{ flex: 1, padding: "10px 0", border: "1px solid", borderColor: form.direction === d ? (d === "BUY" ? "#34d399" : "#f87171") : "#1e2d4a", borderRadius: 8, background: form.direction === d ? (d === "BUY" ? "#064e3b" : "#450a0a") : "#0d1526", color: form.direction === d ? (d === "BUY" ? "#34d399" : "#f87171") : "#7b93b8", fontWeight: 700, cursor: "pointer", fontSize: 14, transition: "all 0.15s" }}>
                  {d}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Session">
            <select value={form.session} onChange={e => setForm(f => ({ ...f, session: e.target.value }))} style={inputStyle}>
              {SESSIONS.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Setup">
            <select value={form.setup} onChange={e => setForm(f => ({ ...f, setup: e.target.value }))} style={inputStyle}>
              {SETUPS.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Timeframe">
            <select value={form.timeframe || "H1"} onChange={e => setForm(f => ({ ...f, timeframe: e.target.value }))} style={inputStyle}>
              {TIMEFRAMES.map(tf => <option key={tf}>{tf}</option>)}
            </select>
          </Field>
          <Field label="Entry Price" required>
            <input type="number" step="any" placeholder="1.08500" value={form.entry} onChange={e => setForm(f => ({ ...f, entry: e.target.value }))} style={inputStyle} />
          </Field>
          <Field label="Stop Loss">
            <input type="number" step="any" placeholder="1.08200" value={form.sl} onChange={e => setForm(f => ({ ...f, sl: e.target.value }))} style={inputStyle} />
          </Field>
          <Field label="Take Profit">
            <input type="number" step="any" placeholder="1.09100" value={form.tp} onChange={e => setForm(f => ({ ...f, tp: e.target.value }))} style={inputStyle} />
          </Field>
          <Field label={`Risk/Reward${rr ? ` — 1:${rr}` : ""}`}>
            <div style={{ ...inputStyle, display: "flex", alignItems: "center", color: rr ? "#fbbf24" : "#4b6080", fontWeight: rr ? 700 : 400 }}>
              {rr ? `1 : ${rr}` : "Fill entry, SL & TP"}
            </div>
          </Field>
          <Field label="Lot Size">
            <input type="number" step="any" placeholder="0.10" value={form.lots} onChange={e => setForm(f => ({ ...f, lots: e.target.value }))} style={inputStyle} />
          </Field>
          <Field label="Outcome">
            <select value={form.outcome} onChange={e => setForm(f => ({ ...f, outcome: e.target.value }))} style={inputStyle}>
              {OUTCOMES.map(o => <option key={o}>{o}</option>)}
            </select>
          </Field>
          <Field label="P&L ($)">
            <input type="number" step="any" placeholder="+120.50" value={form.pnl} onChange={e => setForm(f => ({ ...f, pnl: e.target.value }))} style={inputStyle} />
          </Field>
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Notes / Analysis">
              <textarea rows={3} placeholder="What was your confluence? Any lessons learned?" value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                style={{ ...inputStyle, resize: "vertical", height: 90, fontFamily: "inherit" }} />
            </Field>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <Field label="Chart Screenshot">
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <button onClick={() => fileRef.current.click()} style={{ ...miniBtn("#1e2d4a","#93c5fd"), padding: "10px 20px", fontSize: 13 }}>
                  📷 Upload Image
                </button>
                {form.image && <span style={{ color: "#34d399", fontSize: 12 }}>✓ Image attached</span>}
                {form.image && <button onClick={() => setForm(f => ({ ...f, image: null }))} style={{ ...miniBtn("#450a0a","#f87171"), padding: "6px 12px", fontSize: 12 }}>Remove</button>}
              </div>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleImage} style={{ display: "none" }} />
              {form.image && <img src={form.image} alt="chart" style={{ marginTop: 12, width: "100%", borderRadius: 8, border: "1px solid #1e2d4a", maxHeight: 300, objectFit: "contain" }} />}
            </Field>
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
          <button onClick={saveTrade} style={{ background: "#3b82f6", color: "#fff", border: "none", borderRadius: 8, padding: "12px 28px", fontWeight: 700, cursor: "pointer", fontSize: 14 }}>
            {editing !== null ? "Save Changes" : "Log Trade"}
          </button>
          <button onClick={() => { setView("log"); setEditing(null); setForm({ ...emptyTrade }); }} style={{ ...miniBtn("#1e2d4a","#7b93b8"), padding: "12px 24px", fontSize: 14 }}>
            Cancel
          </button>
        </div>
      </div>
    );
  };

  const TradeDetail = () => {
    if (!selected) return null;
    const { trade: t, idx } = selected;
    const rr = riskReward(t.entry, t.sl, t.tp);
    const pnlVal = parseFloat(t.pnl);
    return (
      <div style={{ padding: "28px 24px", maxWidth: 720, margin: "0 auto" }}>
        <button onClick={() => setView("log")} style={{ ...miniBtn("#1e2d4a","#7b93b8"), marginBottom: 20 }}>← Back to Log</button>
        <div style={{ background: "#0d1526", border: "1px solid #1e2d4a", borderRadius: 14, padding: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 24, color: "#60a5fa" }}>{t.pair}</span>
            <span style={{ color: t.direction === "BUY" ? "#34d399" : "#f87171", fontWeight: 700, fontSize: 16 }}>{t.direction}</span>
            <span style={{ background: t.outcome === "Win" ? "#064e3b" : t.outcome === "Loss" ? "#450a0a" : "#422006", color: t.outcome === "Win" ? "#34d399" : t.outcome === "Loss" ? "#f87171" : "#fbbf24", borderRadius: 6, padding: "3px 10px", fontSize: 12, fontWeight: 700, marginLeft: "auto" }}>{t.outcome}</span>
            <span style={{ color: pnlVal >= 0 ? "#34d399" : "#f87171", fontWeight: 700, fontSize: 18 }}>{formatCurrency(t.pnl)}</span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 20 }}>
            {[["Date",t.date],["Session",t.session],["Setup",t.setup],["Timeframe",t.timeframe||"—"],["Entry",t.entry],["Stop Loss",t.sl],["Take Profit",t.tp],["Risk/Reward",rr?`1:${rr}`:"—"],["Lot Size",t.lots]]
              .map(([k, v], i) => (
                <div key={i}>
                  <div style={{ color: "#4b6080", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>{k}</div>
                  <div style={{ color: "#e2f0ff", fontWeight: 600, marginTop: 4 }}>{v || "—"}</div>
                </div>
              ))}
          </div>
          {t.notes && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ color: "#4b6080", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Notes</div>
              <div style={{ color: "#93c5fd", background: "#0a0f1e", borderRadius: 8, padding: 14, fontSize: 13, lineHeight: 1.6 }}>{t.notes}</div>
            </div>
          )}
          {t.image && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ color: "#4b6080", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 8 }}>Chart Screenshot</div>
              <img src={t.image} alt="chart" style={{ width: "100%", borderRadius: 8, border: "1px solid #1e2d4a", maxHeight: 400, objectFit: "contain" }} />
            </div>
          )}
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => startEdit(t, idx)} style={{ ...miniBtn("#1e2d4a","#93c5fd"), padding: "10px 20px" }}>Edit Trade</button>
            <button onClick={() => deleteTrade(idx)} style={{ ...miniBtn("#450a0a","#f87171"), padding: "10px 20px" }}>Delete</button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{ minHeight: "100vh", background: "#060c19", color: "#e2f0ff", fontFamily: "'Inter', system-ui, sans-serif" }}>
      <Nav />
      {view === "dashboard" && <Dashboard />}
      {view === "log" && <TradeLog />}
      {view === "new" && <TradeForm />}
      {view === "detail" && <TradeDetail />}
    </div>
  );
}
