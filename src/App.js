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
  { id: "housing",   text: "Situazione abitativa",            opts: ["In affitto", "Di proprietà", "Con i genitori"] },
  { id: "car",       text: "Situazione auto",                 opts: ["Ho già una rata", "Voglio acquistarne una", "Non ho auto"] },
  { id: "mensilita", text: "Quante mensilità ricevi all'anno?", opts: ["12", "13", "14"] },
];

/* ── Donut Chart ── */
function DonutChart({ data }) {
  const canvasRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  const slices = useRef([]);

  const draw = (hi = -1) => {
    const cv = canvasRef.current; if (!cv) return;
    const ctx = cv.getContext("2d");
    const cx = 100, cy = 100, outer = 95, inner = 58;
    const total = data.reduce((s, d) => s + d.value, 0);
    ctx.clearRect(0, 0, 200, 200);
    slices.current = [];
    let angle = -Math.PI / 2;
    data.forEach((d, i) => {
      const slice = (d.value / total) * 2 * Math.PI;
      const hov = i === hi, r = hov ? outer + 6 : outer;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, angle, angle + slice);
      ctx.closePath(); ctx.fillStyle = d.color; ctx.fill();
      if (hov) { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke(); }
      const pct = Math.round((d.value / total) * 100);
      if (pct >= 5) {
        const mid = angle + slice / 2, lr = (outer + inner) / 2 + (hov ? 6 : 0);
        ctx.fillStyle = "#fff"; ctx.font = `bold ${hov ? 13 : 11}px sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const pctSal = data[i].pctSalary != null ? data[i].pctSalary : pct;
        ctx.fillText(`${pctSal}%`, cx + Math.cos(mid) * lr, cy + Math.sin(mid) * lr);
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
    const r = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - r.left - 100, y = e.clientY - r.top - 100;
    const dist = Math.sqrt(x*x + y*y);
    if (dist < 58 || dist > 101) return -1;
    let a = Math.atan2(y, x); if (a < -Math.PI/2) a += 2*Math.PI;
    return slices.current.findIndex(sl => a >= sl.start && a < sl.end);
  };

  const onMove = (e) => {
    const i = getSlice(e); draw(i);
    if (i >= 0) { const sl = slices.current[i]; setTooltip({ x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY, name: sl.data.name, value: sl.data.value, pct: sl.pct, pctSalary: sl.data.pctSalary }); }
    else setTooltip(null);
  };

  return (
    <div style={{ position: "relative", textAlign: "center" }}>
      <canvas ref={canvasRef} width={200} height={200} style={{ cursor: "pointer" }}
        onMouseMove={onMove} onMouseLeave={() => { draw(); setTooltip(null); }} />
      {tooltip && (
        <div style={{ position: "absolute", left: tooltip.x+10, top: tooltip.y-10, background: "#1e1b4b", color: "#fff", padding: "6px 10px", borderRadius: 8, fontSize: 12, fontWeight: 600, pointerEvents: "none", whiteSpace: "nowrap", zIndex: 10 }}>
          {tooltip.name}<br />
          {formatEur(tooltip.value)}<br />
          <span style={{ color: "#a5b4fc" }}>su spese: {tooltip.pct}%</span><br />
          <span style={{ color: "#6ee7b7" }}>su stipendio: {tooltip.pctSalary}%</span>
        </div>
      )}
    </div>
  );
}

/* ── Category Row ── */
function CatRow({ k, v, net, custom, setCustom, bonusLabel }) {
  // if user hasn't manually overridden, always follow suggested (which reflects bonus changes)
  const val = custom[k] !== undefined ? custom[k] : Math.round(v.suggested);
  const [inp, setInp] = useState(String(Math.round(v.suggested)));
  // reset override and input when suggested changes (e.g. bonus modified)
  const prevSuggested = useRef(v.suggested);
  useEffect(() => {
    if (prevSuggested.current !== v.suggested) {
      prevSuggested.current = v.suggested;
      setCustom(c => { const next = { ...c }; delete next[k]; return next; });
      setInp(String(Math.round(v.suggested)));
    }
  }, [v.suggested]);
  const max = Math.max(Math.round(net * 0.8), Math.round(v.suggested * 2), 500);
  useEffect(() => { setInp(String(val)); }, [val]);

  const commit = (raw) => { const n = parseInt(raw, 10); if (!isNaN(n) && n >= 0) setCustom(c => ({ ...c, [k]: n })); else setInp(String(val)); };
  const st = { color: val / (v.suggested || 1) <= 0.85 ? "#10b981" : val / (v.suggested || 1) <= 1 ? "#f59e0b" : "#ef4444", label: val / (v.suggested || 1) <= 0.85 ? "✅ Ottimo" : val / (v.suggested || 1) <= 1 ? "⚠️ Attenzione" : "🔴 Troppo" };
  return (
    <div style={s.catRow}>
      <div style={s.catTop}>
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 4 }}>
          <span style={s.catLabel}>{v.label}</span>
          {bonusLabel && <span style={{ fontSize: 10, background: "#ede9fe", color: "#4338ca", borderRadius: 99, padding: "2px 7px", fontWeight: 700 }}>{bonusLabel}</span>}
        </div>
        <div style={s.catRight}>
          <span style={{ fontSize: 12, fontWeight: 700, color: st.color }}>{st.label}</span>
          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ fontSize: 13, color: "#6b7280" }}>€</span>
            <input type="number" value={inp} min={0} max={max}
              style={{ width: 72, padding: "3px 6px", borderRadius: 8, border: "2px solid #e5e7eb", fontSize: 14, fontWeight: 800, color: "#111827", textAlign: "right", outline: "none" }}
              onChange={e => setInp(e.target.value)}
              onBlur={e => commit(e.target.value)}
              onKeyDown={e => e.key === "Enter" && commit(inp)} />
          </div>
        </div>
      </div>
      <input type="range" min={0} max={max} step={10} value={val} style={{ width: "100%", accentColor: v.color }}
        onChange={e => { const n = Number(e.target.value); setCustom(c => ({ ...c, [k]: n })); setInp(String(n)); }} />
      <div style={s.catHint}>Suggerito: {formatEur(v.suggested)} ({Math.round(v.pct*100)}% stipendio)</div>
    </div>
  );
}

/* ── Bonus Panel ── */
function BonusPanel({ bonuses, setBonuses, activeBonuses, setActiveBonuses, totalBonus }) {
  return (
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
                style={s.inputSmall} />
            )}
          </div>
        </div>
      ))}
      {totalBonus > 0 && (
        <div style={{ background: "#d1fae5", borderRadius: 10, padding: "8px 12px", fontSize: 13, fontWeight: 600, color: "#065f46" }}>
          ✅ Benefit totali: {formatEur(totalBonus)}/mese
        </div>
      )}
    </div>
  );
}

/* ── Settings Panel (dashboard) ── */
function SettingsPanel({ salary, setSalary, answers, setAnswers, bonuses, setBonuses, activeBonuses, setActiveBonuses, totalBonus }) {
  const [localSalary, setLocalSalary] = useState(salary);
  const commitSalary = () => { const n = parseFloat(localSalary); if (n > 0) setSalary(String(n)); };

  return (
    <div style={{ background: "#f9fafb", borderRadius: 16, padding: 16, marginBottom: 16, display: "flex", flexDirection: "column", gap: 16 }}>
      {/* Salary */}
      <div>
        <label style={{ ...s.label, marginBottom: 6 }}>💶 Stipendio netto mensile (€)</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input type="number" value={localSalary}
            onChange={e => setLocalSalary(e.target.value)}
            onBlur={commitSalary}
            onKeyDown={e => e.key === "Enter" && commitSalary()}
            style={{ ...s.inputSmall, flex: 1, width: "auto" }} />
        </div>
      </div>
      {/* Mensilità */}
      <div>
        <label style={{ ...s.label, marginBottom: 6 }}>📅 Mensilità annuali</label>
        <div style={{ display: "flex", gap: 8 }}>
          {["12","13","14"].map(m => (
            <button key={m}
              style={{ flex: 1, padding: "8px 0", borderRadius: 10, border: `2px solid ${answers.mensilita === m ? "#6366f1" : "#e5e7eb"}`, background: answers.mensilita === m ? "#ede9fe" : "#fff", fontWeight: 700, fontSize: 14, color: answers.mensilita === m ? "#4338ca" : "#374151", cursor: "pointer" }}
              onClick={() => setAnswers(a => ({ ...a, mensilita: m }))}>
              {m}
            </button>
          ))}
        </div>
      </div>
      {/* Housing */}
      <div>
        <label style={{ ...s.label, marginBottom: 6 }}>🏠 Situazione abitativa</label>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {["In affitto","Di proprietà","Con i genitori"].map(o => (
            <button key={o}
              style={{ padding: "8px 14px", borderRadius: 10, border: `2px solid ${answers.housing === o ? "#6366f1" : "#e5e7eb"}`, background: answers.housing === o ? "#ede9fe" : "#fff", fontWeight: 600, fontSize: 13, color: answers.housing === o ? "#4338ca" : "#374151", cursor: "pointer", textAlign: "left" }}
              onClick={() => setAnswers(a => ({ ...a, housing: o }))}>
              {o}
            </button>
          ))}
        </div>
      </div>
      {/* Car */}
      <div>
        <label style={{ ...s.label, marginBottom: 6 }}>🚗 Situazione auto</label>
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {["Ho già una rata","Voglio acquistarne una","Non ho auto"].map(o => (
            <button key={o}
              style={{ padding: "8px 14px", borderRadius: 10, border: `2px solid ${answers.car === o ? "#6366f1" : "#e5e7eb"}`, background: answers.car === o ? "#ede9fe" : "#fff", fontWeight: 600, fontSize: 13, color: answers.car === o ? "#4338ca" : "#374151", cursor: "pointer", textAlign: "left" }}
              onClick={() => setAnswers(a => ({ ...a, car: o }))}>
              {o}
            </button>
          ))}
        </div>
      </div>
      {/* Bonus */}
      <div>
        <label style={{ ...s.label, marginBottom: 6 }}>🎁 Benefit aziendali</label>
        <BonusPanel bonuses={bonuses} setBonuses={setBonuses} activeBonuses={activeBonuses} setActiveBonuses={setActiveBonuses} totalBonus={totalBonus} />
      </div>
    </div>
  );
}

/* ── App ── */
export default function App() {
  const [step, setStep]                   = useState(0);
  const [salary, setSalary]               = useState("");
  const [answers, setAnswers]             = useState({});
  const [custom, setCustom]               = useState({});
  const [qIdx, setQIdx]                   = useState(0);
  const [bonuses, setBonuses]             = useState({});
  const [activeBonuses, setActiveBonuses] = useState({});
  const [showSettings, setShowSettings]   = useState(false);

  const net = parseFloat(salary) || 0;
  const mensilita = parseInt(answers.mensilita || "12");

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
    Object.entries(budget).filter(([, v]) => v.suggested > 0)
      .map(([k, v]) => { const val = Math.round(custom[k] ?? v.suggested); return { name: v.label, value: val, color: v.color, pctSalary: net > 0 ? Math.round((val / net) * 100) : 0 }; }),
    [budget, custom, net]);

  const totalSpentMonthly = useMemo(() =>
    Object.entries(budget).reduce((s, [k, v]) => k === "risparmio" ? s : s + (custom[k] ?? v.suggested), 0),
    [budget, custom]);

  const monthlySavings = net - totalSpentMonthly;

  // Extra mensilità (13a/14a) are full salary months with no extra expenses
  const annualSavings = useMemo(() => {
    const extraIncome = net * (mensilita - 12);
    return monthlySavings * 12 + extraIncome;
  }, [monthlySavings, net, mensilita]);

  const goNext = () => setStep(s => s + 1);
  const goBack = () => {
    if (step === 1 && qIdx > 0) setQIdx(i => i - 1);
    else if (step === 1 && qIdx === 0) setStep(0);
    else setStep(s => s - 1);
  };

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

  // Step 1 — questions
  if (step === 1) {
    const q = questions[qIdx];
    const isLast = qIdx === questions.length - 1;
    const canAdv = !!answers[q.id];
    const advance = () => { if (!canAdv) return; isLast ? goNext() : setQIdx(i => i + 1); };
    return (
      <div style={s.page}>
        <div style={s.card}>
          <div style={s.stepBadge}>{qIdx+1} / {questions.length}</div>
          <h2 style={s.qTitle}>{q.text}</h2>
          <div style={s.opts}>
            {q.opts.map(o => (
              <button key={o}
                style={{ ...s.optBtn, ...(answers[q.id] === o ? s.optBtnActive : {}) }}
                onClick={() => setAnswers(a => ({ ...a, [q.id]: o }))}>
                {o}
              </button>
            ))}
          </div>
          <div style={s.row}>
            <button style={s.btnSec} onClick={goBack}>← Indietro</button>
            <button style={{ ...s.btn, opacity: canAdv ? 1 : 0.4, marginLeft: "auto" }}
              disabled={!canAdv}
              onClick={advance}
              onKeyDown={e => e.key === "Enter" && canAdv && advance()}
              ref={el => { if (el && canAdv) el.focus(); }}>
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
        <div style={{ marginBottom: 20 }}>
          <BonusPanel bonuses={bonuses} setBonuses={setBonuses} activeBonuses={activeBonuses} setActiveBonuses={setActiveBonuses} totalBonus={totalBonus} />
        </div>
        <div style={s.row}>
          <button style={s.btnSec} onClick={goBack}>← Indietro</button>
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
              {formatEur(net)}/mese · {mensilita} mensilità
              {totalBonus > 0 ? ` · benefit: ${formatEur(totalBonus)}` : ""}
            </p>
          </div>
          <button style={s.btnSec} onClick={() => { setStep(0); setCustom({}); setAnswers({}); setQIdx(0); setSalary(""); setBonuses({}); setActiveBonuses({}); setShowSettings(false); }}>↩ Ricomincia</button>
        </div>

        {/* Settings toggle */}
        <button style={{ ...s.btnSec, marginBottom: 12, fontSize: 13 }} onClick={() => setShowSettings(b => !b)}>
          {showSettings ? "▲ Chiudi impostazioni" : "⚙️ Modifica impostazioni"}
        </button>
        {showSettings && (
          <SettingsPanel
            salary={salary} setSalary={setSalary}
            answers={answers} setAnswers={setAnswers}
            bonuses={bonuses} setBonuses={setBonuses}
            activeBonuses={activeBonuses} setActiveBonuses={setActiveBonuses}
            totalBonus={totalBonus}
          />
        )}

        <div style={{ ...s.savingsBox, background: monthlySavings >= 0 ? "#d1fae5" : "#fee2e2", borderColor: monthlySavings >= 0 ? "#10b981" : "#ef4444" }}>
          <span style={{ fontWeight: 700, color: monthlySavings >= 0 ? "#065f46" : "#991b1b" }}>
            {monthlySavings >= 0 ? "💰 Risparmio mensile:" : "⚠️ Spese eccessive di:"}
          </span>
          <span style={{ fontWeight: 800, fontSize: 20, color: monthlySavings >= 0 ? "#065f46" : "#991b1b" }}>
            {formatEur(Math.abs(monthlySavings))}
          </span>
        </div>

        <div style={{ textAlign: "center", fontSize: 11, color: "#6b7280", marginBottom: 4 }}>
          Le % sulle fette indicano la quota <strong>sullo stipendio</strong> — passa il mouse per il dettaglio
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

        {/* Annual projection */}
        <div style={{ marginTop: 24, borderRadius: 16, overflow: "hidden", border: "2px solid #ede9fe" }}>
          <div style={{ background: "#6366f1", padding: "10px 18px" }}>
            <span style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>📅 Proiezione annuale ({mensilita} mensilità)</span>
          </div>
          <div style={{ background: "#ede9fe", padding: "14px 18px", display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#4338ca" }}>
              <span>Reddito annuo ({mensilita} mensilità)</span>
              <strong>{formatEur(net * mensilita)}</strong>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#4338ca" }}>
              <span>Spese mensili × 12</span>
              <strong>−{formatEur(totalSpentMonthly * 12)}</strong>
            </div>
            {mensilita > 12 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#059669" }}>
                <span>{mensilita - 12 === 1 ? "13ª mensilità" : "13ª e 14ª mensilità"} (intere, senza spese extra)</span>
                <strong>già incluse ↑</strong>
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
};