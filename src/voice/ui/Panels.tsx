// ── The Sage panel: AnswerStrip (4 of 6), interpreted chips, first-run note,
//    compare, starters, session line. Plus the wizard for bad venue audio.
import { Fragment, useEffect, useRef, useState } from "react";
import { CircleCheckBig, Lock, MessageSquare, Mic, RotateCcw, X } from "lucide-react";
import { FOCUS_VIEW, useBoard, VIEW_LABEL } from "../../store";
import { warehouseLabel } from "../../data/orders";
import { useVoice } from "../engine/controller";
import { fmtDuration } from "../engine/savings";
import { ActionCard } from "./Action";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PHASE: Record<string, { word: string; color: string }> = {
  idle: { word: "Ready", color: "var(--voice-idle)" },
  listening: { word: "Listening", color: "var(--voice-listening)" },
  processing: { word: "Thinking", color: "var(--voice-processing)" },
  speaking: { word: "Speaking", color: "var(--voice-speaking)" },
  "awaiting-confirmation": { word: "Waiting for you", color: "var(--voice-awaiting)" },
  unsupported: { word: "Type to ask", color: "var(--voice-idle)" },
};

/** Everything Sage says and proposes, beside the list it is about. */
export function SagePanel() {
  const v = useVoice();
  const proposing = !!v.action && v.stage === "card";
  const quiet = !v.answerVisible && !v.suggestion && !v.lost && !v.compare && !proposing;
  const p = PHASE[v.phase];
  return (
    <aside className="card sage" aria-label="Sage, the voice assistant">
      <div className="sage-h">
        <Mic size={19} />Sage <small>voice</small>
        <span className="phase" role="status" style={{ color: p.color }}><i className={v.phase === "processing" ? "dot" : ""} />{p.word}</span>
      </div>
      <FirstRun />
      {quiet ? <Starters /> : <AnswerStrip />}
      <ComparePanel />
      <InterpretedChips />
      <ActionCard />
      <SavedNote />
      <SessionLine />
    </aside>
  );
}

/** Every spoken word also exists on screen (accessibility) — with replay. */
export function AnswerStrip() {
  const v = useVoice();
  if (!v.answerVisible && !v.suggestion && !v.lost) return null;
  return (
    <div data-voice-kpi="answer" className="rise" key={v.lost ?? v.suggestion?.text ?? v.answer}>
      {v.lost ? (
        <>
          <h3>I heard</h3>
          <p className="q">“{v.lost}”</p>
          <p className="note">Say it once more, or use the filters.</p>
        </>
      ) : v.suggestion ? (
        <>
          <h3>Checking</h3>
          <p>{v.suggestion.text}</p>
          <div className="acts"><button className="btn btn-primary btn-sm" onClick={v.confirm}>Yes</button><button className="btn btn-sm" onClick={v.dismissSuggestion}>No</button></div>
        </>
      ) : (
        <>
          {v.transcript && <><h3>You asked</h3><p className="q">{cap(v.transcript)}</p></>}
          <h3>Answer</h3>
          <p>{v.answer}</p>
          <div className="sage-acts">
            <button className="link" onClick={v.replay}><RotateCcw size={14} />Read it again</button>
            <button className="link" onClick={v.dismissAnswer}><X size={14} />Clear</button>
          </div>
        </>
      )}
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

/** Before the first question: four things to say, each also a button. */
function Starters() {
  const v = useVoice();
  return (
    <>
      <h3>Try asking</h3>
      <div className="starts">
        {HERO.slice(0, 4).map((h) => <button key={h.key} onClick={() => v.simulate(h.u)}><MessageSquare size={15} />{cap(h.u.replace(/^Sage, /, ""))}</button>)}
      </div>
      <p className="note">{v.supported ? "Hold Space and say one, or press it." : "Press one, or type your own question in the bar above."}</p>
    </>
  );
}

/** Verify-what-was-understood: filters and list view as removable chips, in sync with the controls. */
export function InterpretedChips() {
  const { filter, set, view, setView, reset } = useBoard();
  const { focus, clearFocus } = useVoice();
  const chips: { k: string; label: string; value: string; remove: () => void }[] = [];
  if (filter.warehouse !== "all") chips.push({ k: "w", label: "Warehouse", value: warehouseLabel(filter.warehouse), remove: () => set({ warehouse: "all" }) });
  if (filter.carrier !== "all") chips.push({ k: "c", label: "Carrier", value: filter.carrier, remove: () => set({ carrier: "all" }) });
  if (filter.line !== "all") chips.push({ k: "l", label: "Line", value: filter.line, remove: () => set({ line: "all" }) });
  if (filter.status !== "all") chips.push({ k: "s", label: "Status", value: filter.status, remove: () => set({ status: "all" }) });
  if (filter.priority !== "all") chips.push({ k: "p", label: "Priority", value: filter.priority, remove: () => set({ priority: "all" }) });
  if (view !== "all") chips.push({ k: "v", label: "View", value: VIEW_LABEL[view], remove: () => { setView("all"); clearFocus(); } });
  focus.filter((f) => !FOCUS_VIEW[f]).forEach((f) => chips.push({ k: `f-${f}`, label: "About", value: f, remove: clearFocus }));
  if (!chips.length) return null;
  return (
    <div aria-label="What the page is showing">
      <h3>Showing</h3>
      <div className="chips">
        {chips.map((c) => (
          <span key={c.k} className="chip rise">{c.label}: {c.value}<button aria-label={`Remove ${c.label}: ${c.value}`} onClick={c.remove}><X size={14} /></button></span>
        ))}
        {chips.length > 1 && <button className="link" onClick={() => { reset(); clearFocus(); }}>Clear all</button>}
      </div>
    </div>
  );
}

/** First-run microdisclosure: push-to-talk only, local processing, session-only transcripts. */
export function FirstRun() {
  const v = useVoice();
  if (!v.firstRun) return null;
  return (
    <div className="first" role="note">
      <div className="first-h"><Lock size={15} />The microphone is push to talk</div>
      Nothing listens until you hold <b>Space</b> or the microphone button. Your browser turns the speech into text, and transcripts stay in this session. Sage proposes; you confirm before anything is logged.
      <div><button className="btn btn-sm" onClick={v.dismissFirstRun}>Got it</button></div>
    </div>
  );
}

const KPI_WORD: Record<string, string> = { cycle_time: "Order to ship", on_time: "Shipped on time", past_due: "Past ship-by" };
export function ComparePanel() {
  const { compare, closeCompare } = useVoice();
  if (!compare) return null;
  const max = Math.max(...compare.rows.map((r) => r.value), 1);
  const lbl = (k: string) => (compare.dimension === "warehouse" ? warehouseLabel(k) : k);
  const fmtV = (x: number) => (compare.unit === "%" ? `${x}%` : compare.unit === "d" ? `${x} days` : `${x}`);
  const last = compare.rows.length - 1;
  return (
    <div className="rise">
      <h3 className="row">
        {KPI_WORD[compare.kpi] ?? compare.kpi} by {compare.dimension === "line" ? "product line" : compare.dimension}
        <button className="icon-btn" aria-label="Close the comparison" onClick={closeCompare}><X size={16} /></button>
      </h3>
      <div className="cmp">
        {compare.rows.map((r, i) => (
          <Fragment key={r.key}>
            <span>{lbl(r.key)}</span>
            <span className="v">{fmtV(r.value)}</span>
            <span className="w">{i === 0 ? "Best" : i === last ? "Last" : ""}</span>
            <div className="bar"><i style={{ width: `${(r.value / max) * 100}%` }} /></div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/** After "Send it": what Sage says aloud ("saved to the audit log") is also on screen, until the next question. */
function SavedNote() {
  const v = useVoice();
  const [id, setId] = useState<string | null>(null);
  const count = useRef(v.audit.length);
  useEffect(() => { if (v.audit.length > count.current) setId(v.audit[0].id); count.current = v.audit.length; }, [v.audit]);
  useEffect(() => setId(null), [v.stats.queries]);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => { const panel = el.current?.closest(".sage"); if (id && panel) panel.scrollTo({ top: panel.scrollHeight, behavior: "smooth" }); }, [id]); // scroll the panel only, never the page
  const entry = v.audit.find((e) => e.id === id);
  if (!entry || v.action) return null;
  return (
    <div role="status" className="rise" ref={el}>
      <div className="sep" />
      <div className="sugg-l saved-l"><CircleCheckBig size={17} />Saved to the audit log</div>
      <p>{entry.action}</p>
      <p className="note">{entry.at}, Jordan Reyes {entry.actor}</p>
    </div>
  );
}

/** Session value, modeled. The full trail is in the audit log. */
function SessionLine() {
  const v = useVoice();
  const q = v.stats.queries;
  if (!q) return null;
  return (
    <p className="session">
      {q} {q === 1 ? "question" : "questions"} answered{v.stats.secondsSaved ? `, ${fmtDuration(v.stats.secondsSaved)} saved against doing it by hand (modeled)` : ""}.{" "}
      <button className="link" onClick={() => v.setAuditOpen(true)}>Open the audit log</button>
    </p>
  );
}

/** ?wizard=1 — Wizard-of-Oz insurance for bad venue audio: keys 1–7 fire the flows. */
export function Wizard() {
  const v = useVoice();
  const [on] = useState(() => { try { return new URLSearchParams(location.search).get("wizard") === "1"; } catch { return false; } });
  useEffect(() => {
    if (!on) return;
    const k = (e: KeyboardEvent) => { const t = e.target as HTMLElement | null; if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return; const h = HERO.find((x) => x.key === e.key); if (h) v.simulate(h.u); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [on, v]);
  if (!on) return null;
  return (
    <div className="card wizard">
      <h3>Wizard mode, keys 1 to 7</h3>
      {HERO.map((h) => <button key={h.key} onClick={() => v.simulate(h.u)}><b>{h.key}</b>{h.label}</button>)}
    </div>
  );
}
