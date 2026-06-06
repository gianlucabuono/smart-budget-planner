import { useState, useMemo, useEffect, useRef } from "react";

const COLORS = ["#6366f1","#10b981","#f59e0b","#ef4444","#3b82f6","#ec4899","#8b5cf6","#14b8a6","#f97316"];
const formatEur = v => `€${Math.round(v).toLocaleString("it-IT")}`;

const rules = {
  affitto:      { pct: 0.30, label: "🏠 Affitto",          color: COLORS[0] },
  auto:         { pct: 0.15, label: "🚗 Rata Auto",         color: COLORS[1] },
  spesa:        { pct: 0.12, label: "🛒 Spesa Alimentare",  color: COLORS[2] },
  utenze:       { pct: 0.06, label: "💡 Utenze",            color: COLORS[3] },
  salute:       { pct: 0.04, label: "🏥 Salute",            color: COLORS[4] },
  svago:        { pct: 0.08, label: "🎉 Svago",             color: COLORS[5] },
  abbigliamento:{ pct: 0.03, label: "👗 Abbigliamento",     color: COLORS[6] },
  abbonamenti:  { pct: 0.03, label: "📱 Abbonamenti",       color: COLORS[7] },
  risparmio:    { pct: 0.20, label: "💰 Risparmio",         color: COLORS[8] },
};

const bonusOptions = [
  { id: "buoniPasto",   label: "🍱 Buoni Pasto",        hint: "Valore mensile buoni pasto",     target: "spesa"  },
  { id: "rimborsoAuto", label: "⛽ Rimborso Carburante", hint: "Rimborso mensile carburante/km", target: "auto"   },
  { id: "welfare",      label: "🎁 Welfare Aziendale",   hint: "Crediti welfare mensili",        target: "svago"  },
  { id: "ticket",       label: "🏥 Rimborso Sanitario",  hint: "Rimborso mensile spese mediche", target: "salute" },
];

const questions = [
  { id: "housing",  text: "Situazione abitativa", opts: ["In affitto", "Di proprietà", "Con i genitori"] },
  { id: "car",      text: "Situazione auto",       opts: ["Ho già una rata", "Voglio acquistarne una", "Non ho auto"] },
  { id: "mensilita",text: "Quante mensilità ricevi all'anno?", opts: ["12 mensilità", "13 mensilità", "14 mensilità"] },
];

function DonutChart({ data }) {
  const canvasRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  const slices = useRef([]);

  const draw = (highlight = -1) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cx = 100, cy = 100, outer = 95, inner = 58;
    const total = data.reduce((s, d) => s + d.value, 0);
    ctx.clearRect(0, 0, 200, 200);
    slices.current = [];
    let angle = -Math.PI / 2;
    data.forEach((d, i) => {
      const slice = (d.value / total) * 2 * Math.PI;
      const hov = i === highlight;
      const r = hov ? outer + 6 : outer;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.closePath(); ctx.fillStyle = d.color; ctx.fill();
      if (hov) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(); }
      const pct = Math.round((d.value / total) * 100);
      if (pct >= 5) {
        const mid = angle + slice / 2;
        const lr = (outer + inner) / 2 + (hov ? 6 : 0);
        ctx.fillStyle = "#fff";
        ctx.font = `bold ${hov ? 13 : 11}px sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(`${pct}%`, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr);
      }
      slices.current.push({ start: angle, end: angle + slice, data: d, pct });
      angle += slice;
    });
    ctx.beginPath(); ctx.arc(cx, cy, inner, 0, 2*Math.PI); ctx.fillStyle = "#fff"; ctx.fill();
    ctx.fillStyle = "#1e1b4b"; ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("Budget", cx, cy - 8); ctx.fillText("mensile", cx, cy + 10);
  };

  useEffect(() => { draw(); }, [data]);

  const getSlice = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - 100, y = e.clientY - rect.top - 100;
    const dist = Math.sqrt(x*x + y*y);
    if (dist < 58 || dist > 101) return -1;
    let a = Math.atan2(y, x);
    if (a < -Math.PI/2) a += 2*Math.PI;
    return slices.current.findIndex(sl => a >= sl.start && a < sl.end);
  };

  const onMove = (e) => {
    const i = getSlice(e); draw(i);
    if (i >= 0) {
      const sl = slices.current[i];
      setTooltip({ x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, name: sl.data.name, value: sl.data.value, pct: sl.pct });
    } else setTooltip(null);
  };

  return (
    <div style={{ position: "relative", textAlign: "center" }}>
      <canvas ref={canvasRef} width={200} height={200} style={{ cursor: "pointer" }}
        onMouseMove={onMove} onMouseLeave={() => { draw(); setTooltip(null); }} />
      {tooltip && (
        <div style={{ position: "absolute", left: tooltip.x+10, top: tooltip.y-10, background: "#1e1b4b", color: "#fff", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 600, pointerEvents: "none", whiteSpace: "nowrap", zIndex: 10 }}>
          {tooltip.name}<br />{formatEur(tooltip.value)} — {tooltip.pct}%
        </div>
      )}
    </div>
  );
}

const statusFor = (val, suggested) => {
  const r = val / (suggested || 1);
  if (r <= 0.85) return { color: "#10b981", label: "✅ Ottimo" };
  if (r <= 1.0)  return { color: "#f59e0b", label: "⚠️ Attenzione" };
  return { color: "#ef4444", label: "🔴 Troppo" };
};

function CatRow({ k, v, net, custom, setCustom, bonusLabel }) {
  const val = custom[k] !== undefined ? custom[k] : Math.round(v.suggested);
  const [inputVal, setInputVal] = useState(String(val));
  const max = Math.max(Math.round(net * 0.8), Math.round(v.suggested * 2), 500);

  useEffect(() => { setInputVal(String(val)); }, [val]);

  const commit = (raw) => {
    const n = parseInt(raw, 10);
    if (!isNaN(n) && n >= 0) setCustom(c => ({ ...c, [k]: n }));
    else setInputVal(String(val));
  };

  return (
    <div style={s.catRow}>
      <div style={s.catTop}>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
          <span style={s.catLabel}>{v.label}</span>
          {bonusLabel && <span style={{ fontSize: 10, background: "#ede9fe", color: "#4338ca", borderRadius: 99, padding: "2px 7px", fontWeight: 700 }}>{bonusLabel}</span>}
        </div>
        <div style={s.catRight}>
          <span style={{ fontSize: 12, fontWeight: 700, color: statusFor(val, v.suggested).color }}>{statusFor(val, v.suggested).label}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ fontSize: 13, color: "#6b7280" }}>€</span>
            <input type="number" value={inputVal} min={0} max={max}
              style={{ width: 72, padding: "3px 6px", borderRadius: 8, border: "2px solid #e5e7eb", fontSize: 14, fontWeight: 800, color: "#111827", textAlign: "right", outline: "none" }}
              onChange={e => setInputVal(e.target.value)}
              onBlur={e => commit(e.target.value)}
              onKeyDown={e => e.key === "Enter" && commit(inputVal)} />
          </div>
        </div>
      </div>
      <input type="range" min={0} max={max} step={10} value={val}
        style={{ width: "100%", accentColor: v.color }}
        onChange={e => { const n = Number(e.target.value); setCustom(c => ({ ...c, [k]: n })); setInputVal(String(n)); }} />
      <div style={s.catHint}>Suggerito: {formatEur(v.suggested)} ({Math.round(v.pct*100)}% stipendio)</div>
    </div>
  );
}

function BonusPanel({ bonuses, setBonuses, activeBonuses, setActiveBonuses, totalBonus, inline }) {
  return (
    <div style={inline ? { background: "#f9fafb", borderRadius: 16, padding: 16, marginBottom: 16 } : {}}>
      {inline && <div style={{ fontWeight: 700, fontSize: 14, color: "#1e1b4b", marginBottom: 12 }}>🎁 Benefit aziendali</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {bonusOptions.map(b => (
          <div key={b.id} style={{ ...s.bonusRow, borderColor: activeBonuses[b.id] ? "#6366f1" : "#e5e7eb", background: activeBonuses[b.id] ? "#ede9fe" : "#fff" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input type="checkbox" checked={!!activeBonuses[b.id]}
                  onChange={e => setActiveBonuses(a => ({ ...a, [b.id]: e.target.checked }))}
                  style={{ width: 16, height: 16, cursor: "pointer" }} />
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#1f2937" }}>{b.label}</div>
                  <div style={{ fontSize: 11, color: "#6b7280" }}>{b.hint}</div>
                </div>
              </div>
              {activeBonuses[b.id] && (
                <input type="number" placeholder="€/mese" value={bonuses[b.id] || ""}
                  onChange={e => setBonuses(bv => ({ ...bv, [b.id]: e.target.value }))}
                  style={s.inputSmall} autoFocus />
              )}
            </div>
          </div>
        ))}
      </div>
      {totalBonus > 0 && (
        <div style={{ background: "#d1fae5", borderRadius: 10, padding: "8px 12px", marginTop: 10, fontSize: 13, fontWeight: 600, color: "#065f46" }}>
          ✅ Benefit totali: {formatEur(totalBonus)}/mese
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [step, setStep]                   = useState(0);
  const [salary, setSalary]               = useState("");
  const [answers, setAnswers]             = useState({});
  const [custom, setCustom]               = useState({});
  const [qIdx, setQIdx]                   = useState(0);
  const [bonuses, setBonuses]             = useState({});
  const [activeBonuses, setActiveBonuses] = useState({});
  const [showBonus, setShowBonus]         = useState(false);

  const net = parseFloat(salary) || 0;
  const mensilita = answers.mensilita ? parseInt(answers.mensilita) : 12;

  const totalBonus = useMemo(() =>
    bonusOptions.reduce((s, b) => activeBonuses[b.id] ? s + (parseFloat(bonuses[b.id]) || 0) : s, 0),
    [bonuses, activeBonuses]);

  const budget = useMemo(() => {
    const b = {};
    Object.entries(rules).forEach(([k, v]) => {
      let pct = v.pct;
      if (k === "affitto" && answers.housing !== "In affitto") pct = 0;
      if (k === "auto"    && answers.car    === "Non ho auto") pct = 0;
      let suggested = net * pct;
      bonusOptions.forEach(bo => {
        if (activeBonuses[bo.id] && bo.target === k)
          suggested = Math.max(0, suggested - (parseFloat(bonuses[bo.id]) || 0));
      });
      b[k] = { ...v, suggested, pct };
    });
    return b;
  }, [net, answers, bonuses, activeBonuses]);

  const pieData = useMemo(() =>
    Object.entries(budget)
      .filter(([, v]) => v.suggested > 0)
      .map(([k, v]) => ({ name: v.label, value: Math.round(custom[k] ?? v.suggested), color: v.color })),
    [budget, custom]);

  const totalSpentMonthly = useMemo(() =>
    Object.entries(budget).reduce((s, [k, v]) => k === "risparmio" ? s : s + (custom[k] ?? v.suggested), 0),
    [budget, custom]);

  const monthlySavings = net - totalSpentMonthly;

  // Annual savings: regular months * savings + extra mensilità (no extra expenses)
  const annualSavings = useMemo(() => {
    const extraMonths = mensilita - 12;
    return monthlySavings * 12 + net * extraMonths;
  }, [monthlySavings, net, mensilita]);

  const goNext = () => setStep(s => s + 1);

  // Step 0 — salary
  if (step === 0) return (
    <div style={s.page}>
      <div style={s.card}>
        <div style={s.logo}>💰</div>
        <h1 style={s.title}>Smart Budget Planner</h1>
        <p style={s.sub}>Inserisci il tuo stipendio netto mensile per ottenere un piano di budget personalizzato.</p>
        <label style={s.label}>Stipendio netto mensile (€)</label>
        <input style={s.input} type="number" placeholder="es. 1800" value={salary}
          onChange={e => setSalary(e.target.value)}
          onKeyDown={e => e.key === "Enter" && net > 0 && goNext()} autoFocus />
        <button style={{ ...s.btn, opacity: net > 0 ? 1 : 0.4 }} disabled={net <= 0} onClick={goNext}>Continua →</button>
      </div>
    </div>
  );

  // Step 1 — questions (housing, car, mensilità)
  if (step === 1) {
    const q = questions[qIdx];
    const isLast = qIdx === questions.length - 1;
    const canAdvance = !!answers[q.id];
    const advance = () => { if (!canAdvance) return; isLast ? goNext() : setQIdx(i => i + 1); };
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.stepBadge}>{qIdx+1} / {questions.length}</div>
          <h2 style={s.qTitle}>{q.text}</h2>
          <div style={s.opts}>
            {q.opts.map(o => (
              <button key={o}
                style={{ ...s.optBtn, ...(answers[q.id] === o ? s.optBtnActive : {}) }}
                onClick={() => {
                  setAnswers(a => ({ ...a, [q.id]: o }));
                  // auto-advance on click after short delay so state updates
                  setTimeout(() => isLast ? setStep(s => s + 1) : setQIdx(i => i + 1), 150);
                }}>
                {o}
              </button>
            ))}
          </div>
          <div style={s.row}>
            {qIdx > 0 && <button style={s.btnSec} onClick={() => setQIdx(i => i-1)}>← Indietro</button>}
            <button style={{ ...s.btn, opacity: canAdvance ? 1 : 0.4, marginLeft: "auto" }}
              disabled={!canAdvance} onClick={advance}>
              {isLast ? "Aggiungi bonus →" : "Avanti →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Step 2 — bonuses
  if (step === 2) return (
    <div style={s.page}>
      <div style={s.card}>
        <h2 style={s.qTitle}>🎁 Hai dei benefit aziendali?</h2>
        <p style={s.sub}>Seleziona i benefit e inserisci il valore mensile. Verranno sottratti dalle relative voci di spesa.</p>
        <BonusPanel bonuses={bonuses} setBonuses={setBonuses} activeBonuses={activeBonuses} setActiveBonuses={setActiveBonuses} totalBonus={totalBonus} />
        <div style={s.row}>
          <button style={s.btnSec} onClick={() => setStep(1)}>← Indietro</button>
          <button style={{ ...s.btn, marginLeft: "auto" }} onClick={goNext}>Vedi il mio budget 🚀</button>
        </div>
      </div>
    </div>
  );

  // Step 3 — dashboard
  return (
    <div style={s.page}>
      <div style={{ ...s.card, maxWidth: 700 }}>
        <div style={s.headerRow}>
          <div>
            <h2 style={s.title}>Il tuo Budget Mensile</h2>
            <p style={s.sub}>
              Stipendio: <strong>{formatEur(net)}/mese</strong> · <strong>{mensilita} mensilità</strong>
              {totalBonus > 0 ? ` · benefit: ${formatEur(totalBonus)}` : ""}
            </p>
          </div>
          <button style={s.btnSec} onClick={() => { setStep(0); setCustom({}); setAnswers({}); setQIdx(0); setSalary(""); setBonuses({}); setActiveBonuses({}); }}>↩ Ricomincia</button>
        </div>

        <button style={{ ...s.btnSec, marginBottom: 12, fontSize: 13 }} onClick={() => setShowBonus(b => !b)}>
          {showBonus ? "▲ Nascondi benefit" : "🎁 Modifica benefit"}
        </button>
        {showBonus && <BonusPanel bonuses={bonuses} setBonuses={setBonuses} activeBonuses={activeBonuses} setActiveBonuses={setActiveBonuses} totalBonus={totalBonus} inline />}

        <div style={{ ...s.savingsBox, background: monthlySavings >= 0 ? "#d1fae5" : "#fee2e2", borderColor: monthlySavings >= 0 ? "#10b981" : "#ef4444" }}>
          <span style={{ fontWeight: 700, color: monthlySavings >= 0 ? "#065f46" : "#991b1b" }}>
            {monthlySavings >= 0 ? "💰 Risparmio mensile:" : "⚠️ Spese eccessive di:"}
          </span>
          <span style={{ fontWeight: 800, fontSize: 20, color: monthlySavings >= 0 ? "#065f46" : "#991b1b" }}>
            {formatEur(Math.abs(monthlySavings))}
          </span>
        </div>

        <DonutChart data={pieData} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", margin: "12px 0" }}>
          {pieData.map((d, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "#374151" }}>
              <div style={{ width: 10, height: 10, borderRadius: 2, background: d.color, flexShrink: 0 }} />
              {d.name}
            </div>
          ))}
        </div>

        <div style={s.categories}>
          {Object.entries(budget).filter(([, v]) => v.suggested > 0).map(([k, v]) => {
            const bonus = bonusOptions.find(b => activeBonuses[b.id] && b.target === k);
            return <CatRow key={k} k={k} v={v} net={net} custom={custom} setCustom={setCustom}
              bonusLabel={bonus ? `−${formatEur(bonuses[bonus.id])} benefit` : null} />;
          })}
        </div>

        {/* Annual projection with mensilità */}
        <div style={{ marginTop: 24, borderRadius: 16, overflow: "hidden", border: "2px solid #ede9fe" }}>
          <div style={{ background: "#6366f1", padding: "10px 18px" }}>
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>📅 Proiezione annuale ({mensilita} mensilità)</span>
          </div>
          <div style={{ background: "#ede9fe", padding: "14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#4338ca" }}>
              <span>Reddito annuo lordo</span>
              <strong>{formatEur(net * mensilita)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#4338ca" }}>
              <span>Spese annue stimate (12 mesi)</span>
              <strong>−{formatEur(totalSpentMonthly * 12)}</strong>
            </div>
            {mensilita > 12 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#059669" }}>
                <span>Mensilità extra ({mensilita - 12} × {formatEur(net)})</span>
                <strong>+{formatEur(net * (mensilita - 12))}</strong>
              </div>
            )}
            <div style={{ borderTop: "1px solid #c4b5fd", paddingTop: 8, display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 16, color: annualSavings >= 0 ? "#065f46" : "#991b1b" }}>
              <span>💰 Risparmio annuo totale</span>
              <span>{formatEur(Math.max(0, annualSavings))}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const s = {
  page:        { minHeight: "100vh", background: "linear-gradient(135deg,#6366f1 0%,#8b5cf6 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "'Segoe UI',sans-serif" },
  card:        { background: "#fff", borderRadius: 24, padding: "36px 32px", width: "100%", maxWidth: 480, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" },
  logo:        { fontSize: 48, textAlign: "center", marginBottom: 8 },
  title:       { fontSize: 24, fontWeight: 800, color: "#1e1b4b", margin: "0 0 6px" },
  sub:         { color: "#6b7280", fontSize: 14, margin: "0 0 24px" },
  label:       { display: "block", fontWeight: 600, color: "#374151", marginBottom: 8, fontSize: 14 },
  input:       { width: "100%", padding: "14px 16px", borderRadius: 12, border: "2px solid #e5e7eb", fontSize: 18, fontWeight: 700, outline: "none", boxSizing: "border-box", marginBottom: 20 },
  inputSmall:  { padding: "8px 12px", borderRadius: 10, border: "2px solid #c4b5fd", fontSize: 14, fontWeight: 600, outline: "none", width: 90 },
  btn:         { background: "linear-gradient(135deg,#6366f1,#8b5cf6)", color: "#fff", border: "none", borderRadius: 12, padding: "14px 28px", fontSize: 16, fontWeight: 700, cursor: "pointer", display: "block", width: "100%" },
  btnSec:      { background: "#f3f4f6", color: "#374151", border: "none", borderRadius: 12, padding: "10px 18px", fontSize: 14, fontWeight: 600, cursor: "pointer" },
  stepBadge:   { background: "#ede9fe", color: "#6d28d9", borderRadius: 99, padding: "4px 14px", fontSize: 13, fontWeight: 700, display: "inline-block", marginBottom: 16 },
  qTitle:      { fontSize: 20, fontWeight: 800, color: "#1e1b4b", marginBottom: 20 },
  opts:        { display: "flex", flexDirection: "column", gap: 10, marginBottom: 28 },
  optBtn:      { padding: "14px 20px", borderRadius: 12, border: "2px solid #e5e7eb", background: "#f9fafb", fontSize: 15, fontWeight: 600, cursor: "pointer", textAlign: "left" },
  optBtnActive:{ border: "2px solid #6366f1", background: "#ede9fe", color: "#4338ca" },
  row:         { display: "flex", alignItems: "center", gap: 12 },
  headerRow:   { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 },
  savingsBox:  { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 18px", borderRadius: 12, border: "2px solid", marginBottom: 20 },
  bonusRow:    { borderRadius: 12, border: "2px solid", padding: "10px 12px" },
  categories:  { display: "flex", flexDirection: "column", gap: 18, marginTop: 8 },
  catRow:      { background: "#f9fafb", borderRadius: 12, padding: "14px 16px" },
  catTop:      { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 },
  catLabel:    { fontWeight: 700, fontSize: 14, color: "#1f2937" },
  catRight:    { display: "flex", alignItems: "center", gap: 8 },
  catHint:     { fontSize: 11, color: "#9ca3af", marginTop: 4 },
  projection:  { display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24, padding: "14px 18px", background: "#ede9fe", borderRadius: 12, fontWeight: 600, color: "#4338ca" },
};