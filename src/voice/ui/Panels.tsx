// ── AnswerStrip (4 of 6), InterpretedChips, savings toast, first-run, wizard, compare
import { useEffect, useState } from "react";
import { Lock, RotateCcw, Trophy, TriangleAlert, X, Zap } from "lucide-react";
import { useBoard } from "../../store";
import { warehouseLabel } from "../../data/orders";
import { useVoice } from "../engine/controller";
import { fmtDuration } from "../engine/savings";

/** Every spoken word also exists on screen (accessibility) — with replay. */
export function AnswerStrip() {
  const v = useVoice();
  if (!v.answerVisible && !v.suggestion && !v.lost) return null;
  return (
    <div data-voice-kpi="answer" className="rise" style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10, background: v.lost ? "var(--warn-bg)" : v.suggestion ? "var(--info-bg)" : "var(--surface)", border: `1px solid ${v.lost ? "#fde68a" : v.suggestion ? "#bae6fd" : "var(--line)"}`, marginBottom: 12, fontSize: 13.5 }}>
      <span style={{ width: 8, height: 8, borderRadius: 999, background: v.lost ? "var(--warn)" : v.suggestion ? "var(--info)" : "var(--voice-speaking)", flexShrink: 0 }} />
      {v.lost ? (
        <span style={{ flex: 1 }}><b style={{ fontWeight: 600 }}>I heard:</b> “{v.lost}” — say it once more, or tap a filter on the left.</span>
      ) : v.suggestion ? (
        <span style={{ flex: 1, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{v.suggestion.text}<button className="btn btn-primary" style={{ padding: "4px 10px", fontSize: 12 }} onClick={v.confirm}>Yes</button><button className="btn btn-ghost" style={{ padding: "4px 10px", fontSize: 12 }} onClick={v.dismissSuggestion}>No</button></span>
      ) : (
        <>
          <span style={{ flex: 1, color: "var(--ink-2)" }}><b style={{ fontWeight: 600, color: "var(--ink)" }}>Sage:</b> {v.answer}</span>
          <button aria-label="Replay" title="Replay" onClick={v.replay} style={{ border: "none", background: "transparent", color: "var(--ink-3)", cursor: "pointer" }}><RotateCcw size={14} /></button>
          <button aria-label="Dismiss" onClick={v.dismissAnswer} style={{ border: "none", background: "transparent", color: "var(--ink-3)", cursor: "pointer" }}><X size={14} /></button>
        </>
      )}
    </div>
  );
}

/** Verify-what-was-understood: interpreted filters as removable chips, in sync with the rail. */
export function InterpretedChips() {
  const { filter, set } = useBoard();
  const { focus, clearFocus } = useVoice();
  const chips: { k: string; label: string; value: string; remove: () => void; focus?: boolean }[] = [];
  if (filter.warehouse !== "all") chips.push({ k: "w", label: "Warehouse", value: warehouseLabel(filter.warehouse), remove: () => set({ warehouse: "all" }) });
  if (filter.carrier !== "all") chips.push({ k: "c", label: "Carrier", value: filter.carrier, remove: () => set({ carrier: "all" }) });
  if (filter.line !== "all") chips.push({ k: "l", label: "Line", value: filter.line, remove: () => set({ line: "all" }) });
  if (filter.status !== "all") chips.push({ k: "s", label: "Status", value: filter.status, remove: () => set({ status: "all" }) });
  if (filter.priority !== "all") chips.push({ k: "p", label: "Priority", value: filter.priority, remove: () => set({ priority: "all" }) });
  focus.forEach((f) => chips.push({ k: `f-${f}`, label: "Focus", value: f, remove: clearFocus, focus: true }));
  if (!chips.length) return null;
  return (
    <div aria-label="Interpreted filters" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
      {chips.map((c) => (
        <span key={c.k} className="rise" style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 6px 4px 10px", borderRadius: 999, fontSize: 12.5, background: c.focus ? "var(--info-bg)" : "var(--primary-50)", border: `1px solid ${c.focus ? "#bae6fd" : "var(--primary-200)"}`, color: c.focus ? "var(--info)" : "var(--primary-700)" }}>
          <span style={{ opacity: .7 }}>{c.label}:</span> <b style={{ fontWeight: 600 }}>{c.value}</b>
          <button aria-label={`Remove ${c.label}`} onClick={c.remove} style={{ width: 18, height: 18, borderRadius: 999, border: "none", background: "rgba(0,0,0,.06)", cursor: "pointer", display: "grid", placeItems: "center", color: "inherit" }}><X size={11} /></button>
        </span>
      ))}
    </div>
  );
}

export function SavingsToast() {
  const { lastSaved } = useVoice();
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => { if (!lastSaved) return; setShown(lastSaved); const t = setTimeout(() => setShown(null), 3400); return () => clearTimeout(t); }, [lastSaved]);
  if (!shown) return null;
  return (
    <div className="pop" style={{ position: "fixed", left: 22, bottom: 22, zIndex: 57, display: "flex", alignItems: "center", gap: 10, background: "var(--ink)", color: "#fff", padding: "10px 14px", borderRadius: 12, boxShadow: "var(--shadow-lg)", fontSize: 13 }}>
      <span style={{ width: 26, height: 26, borderRadius: 7, background: "rgba(255,255,255,.12)", display: "grid", placeItems: "center" }}><Zap size={14} color="#6ee7b7" /></span>
      <div><b style={{ fontWeight: 600 }}>{fmtDuration(shown)} saved</b> <span style={{ opacity: .7 }}>vs. filtering and scanning by hand (modeled)</span></div>
    </div>
  );
}

/** First-run microdisclosure: push-to-talk only, local processing, session-only transcripts. */
export function FirstRun() {
  const v = useVoice();
  if (!v.firstRun) return null;
  return (
    <div className="pop card" role="dialog" style={{ position: "fixed", left: "50%", bottom: 84, transform: "translateX(-50%)", zIndex: 59, width: 400, padding: 14, background: "var(--ink)", color: "#fff", border: "none", boxShadow: "var(--shadow-lg)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600, fontSize: 14 }}><Lock size={14} color="#6ee7b7" /> Meet Sage — your voice analyst</div>
      <p style={{ margin: "6px 0 10px", fontSize: 12.5, lineHeight: 1.5, color: "rgba(255,255,255,.78)" }}>The mic is <b style={{ color: "#fff" }}>push-to-talk only</b> — nothing listens until you hold Space or the mic. Audio is processed by your browser; transcripts stay in this session. Sage proposes; you confirm before anything is logged.</p>
      <button className="btn btn-primary" style={{ padding: "6px 12px", fontSize: 12.5 }} onClick={v.dismissFirstRun}>Got it</button>
      <div style={{ position: "absolute", left: "50%", bottom: -6, width: 12, height: 12, background: "var(--ink)", transform: "translateX(-50%) rotate(45deg)" }} />
    </div>
  );
}

export const HERO = [
  { key: "1", label: "Past due · DC-02", u: "Sage, show me past due orders for DC-02" },
  { key: "2", label: "What needs my attention", u: "What needs my attention today?" },
  { key: "3", label: "On-time trend · priority", u: "How's on-time shipping trending for priority orders?" },
  { key: "4", label: "Compare cycle time · warehouses", u: "Compare cycle time across warehouses" },
  { key: "5", label: "Draft that email", u: "Draft that email" },
  { key: "6", label: "Report to Bluebird", u: "Report this to Bluebird Express" },
  { key: "7", label: "Send it", u: "Send it" },
];
/** ?wizard=1 — Wizard-of-Oz insurance for bad venue audio: keys 1–7 fire the flows. */
export function Wizard() {
  const v = useVoice();
  const [on] = useState(() => { try { return new URLSearchParams(location.search).get("wizard") === "1"; } catch { return false; } });
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return; const h = HERO.find((x) => x.key === e.key); if (h) v.simulate(h.u); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on, v]);
  if (!on) return null;
  return (
    <div className="card" style={{ position: "fixed", left: 22, top: 70, zIndex: 56, width: 250, padding: 10, fontSize: 12 }}>
      <div style={{ fontWeight: 700, fontSize: 11, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 6 }}>Wizard mode · keys 1–7</div>
      {HERO.map((h) => <button key={h.key} onClick={() => v.simulate(h.u)} style={{ display: "flex", gap: 8, width: "100%", textAlign: "left", border: "none", background: "transparent", padding: "5px 4px", cursor: "pointer", fontSize: 12.5, color: "var(--ink-2)" }}><b className="mono" style={{ color: "var(--primary-700)" }}>{h.key}</b> {h.label}</button>)}
    </div>
  );
}

export function ComparePanel() {
  const { compare, closeCompare } = useVoice();
  if (!compare) return null;
  const max = Math.max(...compare.rows.map((r) => r.value), 1);
  const lbl = (k: string) => (compare.dimension === "warehouse" ? warehouseLabel(k) : k);
  const fmtV = (x: number) => (compare.unit === "%" ? `${x}%` : compare.unit === "d" ? `${x}d` : `${x}`);
  return (
    <div className="pop card" style={{ position: "fixed", left: 22, bottom: 84, zIndex: 58, width: 380, padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>{compare.kpi.replace("_", " ")} by {compare.dimension}</div>
        <button aria-label="Close" onClick={closeCompare} style={{ marginLeft: "auto", border: "none", background: "transparent", color: "var(--ink-4)", cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {compare.rows.map((r, i) => {
          const best = i === 0, worst = i === compare.rows.length - 1;
          const col = best ? "var(--primary)" : worst ? "var(--danger)" : "var(--ink-4)";
          return (
            <div key={r.key} style={{ display: "grid", gridTemplateColumns: "130px 1fr 52px", alignItems: "center", gap: 10, fontSize: 12.5 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 600, color: "var(--ink-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{best ? <Trophy size={12} color={col} /> : worst ? <TriangleAlert size={12} color={col} /> : null}{lbl(r.key)}</span>
              <div style={{ height: 8, background: "var(--line-2)", borderRadius: 999, overflow: "hidden" }}><div style={{ width: `${(r.value / max) * 100}%`, height: "100%", background: col, borderRadius: 999, transition: "width var(--motion-slow) var(--ease-out)" }} /></div>
              <span className="mono" style={{ textAlign: "right", fontWeight: 600, color: col }}>{fmtV(r.value)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
