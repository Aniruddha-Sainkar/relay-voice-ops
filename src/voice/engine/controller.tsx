// ── VoiceController — the 5-state machine + confirm/audit flow ───────────────
// idle → listening → processing → speaking → awaiting-confirmation. Push-to-talk
// only (hold Space or the mic). Barge-in is guarded: a tap shorter than the
// --barge-guard token PAUSES the read-back and resumes it; a real utterance cancels.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { WebRecognizer, WebSynthesizer } from "../adapters";
import { parse } from "../intent/parser";
import { CONFIDENCE, type ParseResult, type VoiceIntent } from "../intent/schema";
import { useBoard } from "../../store";
import type { ProposedAction } from "./actions";
import { deriveAction, describe, fulfill, type CompareData, type SpotlightPlan } from "./fulfillment";
import { PERSONA } from "./readback";

export type Phase = "unsupported" | "idle" | "listening" | "processing" | "speaking" | "awaiting-confirmation";
export type AuditEntry = { id: string; at: string; actor: string; transcript: string; intent: VoiceIntent; action: string };
type Stage = "none" | "card" | "preview";

const BARGE_GUARD_MS = 250; // mirrors --barge-guard
const LS = { first: "relay.sage.firstRun", mode: "relay.sage.ptt" };

export type Voice = {
  supported: boolean; phase: Phase; level: number; partial: string; transcript: string;
  answer: string; answerVisible: boolean; focus: string[]; spotlight: SpotlightPlan | null; sweep: number;
  suggestion: { text: string; intent: VoiceIntent } | null; lost: string | null;
  action: ProposedAction | null; stage: Stage; draft: string; setDraft: (s: string) => void;
  compare: CompareData | null; closeCompare: () => void;
  audit: AuditEntry[]; unknowns: { at: string; transcript: string }[];
  stats: { queries: number; drafted: number; secondsSaved: number }; lastSaved: number | null;
  helpOpen: boolean; setHelpOpen: (b: boolean) => void; auditOpen: boolean; setAuditOpen: (b: boolean) => void;
  firstRun: boolean; dismissFirstRun: () => void; pttHold: boolean; setPttHold: (b: boolean) => void;
  start: () => void; stop: () => void; simulate: (u: string) => void;
  confirm: () => void; cancel: () => void; edit: () => void; commit: () => void;
  dismissAnswer: () => void; replay: () => void; clearSpotlight: () => void; clearFocus: () => void; dismissSuggestion: () => void;
};
const Ctx = createContext<Voice | null>(null);

function sentenceOffsets(t: string) { const o = [0]; const re = /[.!?]\s+/g; let m; while ((m = re.exec(t))) o.push(m.index + m[0].length); return o; }
const stamp = () => new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const board = useBoard();
  const rec = useRef(new WebRecognizer()).current;
  const tts = useRef(new WebSynthesizer()).current;
  const supported = rec.supported;

  const [phase, setPhase] = useState<Phase>(supported ? "idle" : "unsupported");
  const [level, setLevel] = useState(0);
  const [partial, setPartial] = useState("");
  const [transcript, setTranscript] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerVisible, setAnswerVisible] = useState(false);
  const [focus, setFocus] = useState<string[]>([]);
  const [spotlight, setSpotlight] = useState<SpotlightPlan | null>(null);
  const [sweep, setSweep] = useState(0);
  const [suggestion, setSuggestion] = useState<{ text: string; intent: VoiceIntent } | null>(null);
  const [lost, setLost] = useState<string | null>(null);
  const [action, setAction] = useState<ProposedAction | null>(null);
  const [stage, setStage] = useState<Stage>("none");
  const [draft, setDraft] = useState("");
  const [compare, setCompare] = useState<CompareData | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [unknowns, setUnknowns] = useState<{ at: string; transcript: string }[]>([]);
  const [stats, setStats] = useState({ queries: 0, drafted: 0, secondsSaved: 0 });
  const [lastSaved, setLastSaved] = useState<number | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [firstRun, setFirstRun] = useState(false);
  const [pttHold, setPttHoldState] = useState(true);

  const phaseRef = useRef(phase); phaseRef.current = phase;
  const stageRef = useRef(stage); stageRef.current = stage;
  const actionRef = useRef(action); actionRef.current = action;
  const suggestionRef = useRef(suggestion); suggestionRef.current = suggestion;
  const lastParse = useRef<ParseResult | null>(null);
  const transcriptRef = useRef("");
  const sweepTimer = useRef<number | null>(null);
  const linger = useRef<number | null>(null);
  const pressAt = useRef(0);
  const pausedSpeech = useRef(false);

  useEffect(() => {
    try { if (supported && !localStorage.getItem(LS.first)) setFirstRun(true); const m = localStorage.getItem(LS.mode); if (m === "toggle") setPttHoldState(false); } catch { /* noop */ }
  }, [supported]);

  const clearTimers = () => { if (sweepTimer.current) window.clearInterval(sweepTimer.current); if (linger.current) window.clearTimeout(linger.current); sweepTimer.current = linger.current = null; };
  const clearSpotlight = useCallback(() => { clearTimers(); setSpotlight(null); setSweep(0); }, []);

  const speak = useCallback((text: string, plan: SpotlightPlan | null, done?: () => void) => {
    if (!text) return done?.();
    const offsets = plan?.sequential ? sentenceOffsets(text) : null;
    const n = plan?.targets.length ?? 0;
    setPhase("speaking");
    tts.speak(text, {
      onStart: () => {
        if (plan?.sequential && n) {
          setSweep(0); let i = 0;
          sweepTimer.current = window.setInterval(() => { i = Math.min(i + 1, n - 1); setSweep(i); if (i >= n - 1 && sweepTimer.current) { window.clearInterval(sweepTimer.current); sweepTimer.current = null; } }, Math.max(1200, Math.round((text.length * 60) / n)));
        }
      },
      onBoundary: (ci) => { if (!offsets || !n) return; let idx = 0; for (let s = 0; s < offsets.length; s++) if (ci >= offsets[s]) idx = s; setSweep(Math.min(idx, n - 1)); },
      onEnd: () => { clearTimers(); done?.(); },
    });
  }, [tts]);

  const present = (f: { answer: string; spotlight?: SpotlightPlan; action?: ProposedAction; focus?: string[]; saved?: number; compare?: CompareData }, intent: VoiceIntent) => {
    setAnswer(f.answer); setAnswerVisible(!!f.answer);
    setFocus(f.focus ?? []); // a new answer resets the focus chips unless it sets its own
    setCompare(f.compare ?? null);
    if (f.spotlight) { clearTimers(); setSpotlight(f.spotlight); setSweep(0); } else clearSpotlight();
    if (intent.type !== "help") { setStats((s) => ({ ...s, queries: s.queries + 1, secondsSaved: s.secondsSaved + (f.saved ?? 0) })); if (f.saved) setLastSaved(f.saved); }
    if (f.action) { setAction(f.action); setStage("card"); }
    speak(f.answer, f.spotlight ?? null, () => {
      if (f.spotlight) linger.current = window.setTimeout(() => setSpotlight(null), f.spotlight.sequential ? 1800 : 2600);
      setPhase(actionRef.current || f.action ? "awaiting-confirmation" : "idle");
    });
  };

  const act = (intent: VoiceIntent) => present(fulfill(intent, board.filter, board), intent);

  // ── Action flow ──────────────────────────────────────────────────────────
  const doConfirm = (normalized: string) => {
    const s = suggestionRef.current;
    if (s) { setSuggestion(null); return act(s.intent); }               // "yes" answers "Did you mean…?"
    const pending = actionRef.current, st = stageRef.current;
    if (st === "card" && pending) { setDraft(pending.body); setStage("preview"); setPhase("awaiting-confirmation"); tts.speak(PERSONA.confirm.preview(pending.kind)); return; }
    if (st === "preview" && pending) return doCommit();
    const derived = deriveAction(normalized, board.filter);
    if (derived) { setAction(derived); setDraft(derived.body); setStage("preview"); setPhase("awaiting-confirmation"); tts.speak(PERSONA.confirm.preview(derived.kind)); return; }
    setPhase("idle"); tts.speak(PERSONA.recovery.nothingToConfirm());
  };
  const doCancel = () => { setAction(null); setStage("none"); setSuggestion(null); setPhase("idle"); tts.speak(PERSONA.recovery.cancelled()); };
  const doEdit = () => { const p = actionRef.current; if (p) { setDraft((d) => d || p.body); setStage("preview"); setPhase("awaiting-confirmation"); } };
  const doCommit = () => {
    const p = actionRef.current; if (!p) return;
    const entry: AuditEntry = { id: `a_${Date.now()}`, at: stamp(), actor: "via Sage", transcript: transcriptRef.current || lastParse.current?.normalized || "", intent: lastParse.current?.intent ?? { type: "unknown", transcript: "" }, action: p.kind === "email" ? `Email drafted to ${p.recipient} — “${p.subject}”` : `Carrier report drafted — “${p.subject}”` };
    setAudit((a) => [entry, ...a]); setStats((s) => ({ ...s, drafted: s.drafted + 1 }));
    setAction(null); setStage("none"); setPhase("idle"); tts.speak(PERSONA.confirm.committed());
  };

  // ── Utterance handling with confidence tiers ─────────────────────────────
  const handle = useCallback((raw: string) => {
    setLost(null); setSuggestion(null); setPhase("processing");
    const r = parse(raw); lastParse.current = r; const it = r.intent;
    if (it.type === "action_confirm") return doConfirm(r.normalized);
    if (it.type === "action_cancel") return doCancel();
    if (it.type === "action_edit") return doEdit();
    if (it.type === "unknown") {
      setUnknowns((u) => [{ at: stamp(), transcript: raw }, ...u].slice(0, 50));
      return present({ answer: it.refusal ? PERSONA.recovery.refuse(it.refusal) : PERSONA.recovery.unknown("show past due at DC-02") }, it);
    }
    if (r.confidence < CONFIDENCE.UNSURE) {           // lost: show transcript, re-prompt
      setLost(raw); setPhase("idle"); tts.speak(PERSONA.recovery.lost()); return;
    }
    if (r.confidence < CONFIDENCE.SURE) {             // half-sure: ask before acting
      const g = describe(it); setSuggestion({ text: PERSONA.recovery.didYouMean(g), intent: it }); setPhase("idle"); tts.speak(PERSONA.recovery.didYouMean(g)); return;
    }
    if (it.type === "help") setHelpOpen(true);
    act(it);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [board]);

  // ── Push-to-talk with barge-in guard ─────────────────────────────────────
  const start = useCallback(() => {
    if (!supported || rec.active) return;
    pressAt.current = Date.now();
    if (tts.speaking()) { try { window.speechSynthesis.pause(); pausedSpeech.current = true; } catch { /* noop */ } }
    setSuggestion(null); setLost(null); setPartial(""); transcriptRef.current = "";
    rec.start({
      onStart: () => setPhase("listening"),
      onPartial: (t) => { setPartial(t); if (pausedSpeech.current) { tts.cancel(); pausedSpeech.current = false; } },
      onFinal: (t) => { transcriptRef.current = t; setTranscript(t); setPartial(""); if (pausedSpeech.current) { tts.cancel(); pausedSpeech.current = false; } handle(t); },
      onError: () => setPhase("idle"),
      onEnd: () => { if (phaseRef.current === "listening") setPhase(actionRef.current ? "awaiting-confirmation" : "idle"); },
      onLevel: setLevel,
    });
  }, [supported, rec, tts, handle]);

  const stop = useCallback(() => {
    const held = Date.now() - pressAt.current;
    rec.stop();
    // Tap shorter than the guard with nothing heard → not a barge-in; resume the read-back.
    if (pausedSpeech.current && held < BARGE_GUARD_MS && !transcriptRef.current) { try { window.speechSynthesis.resume(); } catch { /* noop */ } pausedSpeech.current = false; setPhase("speaking"); }
    else if (pausedSpeech.current) { tts.cancel(); pausedSpeech.current = false; }
  }, [rec, tts]);

  const simulate = useCallback((u: string) => { tts.cancel(); transcriptRef.current = u; setTranscript(u); setPartial(""); handle(u); }, [handle, tts]);
  // Dev / demo hook: window.Sage.simulate("show me past due orders for DC-02")
  useEffect(() => { (window as any).Sage = { simulate }; return () => { delete (window as any).Sage; }; }, [simulate]);

  useEffect(() => {
    if (!supported) return;
    const typing = (el: EventTarget | null) => { const n = el as HTMLElement | null; return !!n && (n.tagName === "INPUT" || n.tagName === "TEXTAREA" || n.isContentEditable); };
    let holding = false;
    const down = (e: KeyboardEvent) => { if (e.code !== "Space" || typing(e.target) || e.repeat) return; e.preventDefault(); if (pttHold) { holding = true; start(); } else (rec.active ? stop() : start()); };
    const up = (e: KeyboardEvent) => { if (e.code !== "Space" || !holding) return; holding = false; e.preventDefault(); stop(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") clearSpotlight(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("keydown", esc); };
  }, [supported, pttHold, start, stop, rec, clearSpotlight]);

  const value = useMemo<Voice>(() => ({
    supported, phase, level, partial, transcript, answer, answerVisible, focus, spotlight, sweep, suggestion, lost,
    action, stage, draft, setDraft, compare, closeCompare: () => setCompare(null), audit, unknowns, stats, lastSaved,
    helpOpen, setHelpOpen, auditOpen, setAuditOpen, firstRun,
    dismissFirstRun: () => { setFirstRun(false); try { localStorage.setItem(LS.first, "1"); } catch { /* noop */ } },
    pttHold, setPttHold: (b) => { setPttHoldState(b); try { localStorage.setItem(LS.mode, b ? "hold" : "toggle"); } catch { /* noop */ } },
    start, stop, simulate,
    confirm: () => doConfirm(lastParse.current?.normalized ?? ""), cancel: doCancel, edit: doEdit, commit: doCommit,
    dismissAnswer: () => setAnswerVisible(false), replay: () => { if (answer) { setAnswerVisible(true); tts.speak(answer); } },
    clearSpotlight, clearFocus: () => { setFocus([]); clearSpotlight(); }, dismissSuggestion: () => setSuggestion(null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [supported, phase, level, partial, transcript, answer, answerVisible, focus, spotlight, sweep, suggestion, lost, action, stage, draft, compare, audit, unknowns, stats, lastSaved, helpOpen, auditOpen, firstRun, pttHold, start, stop, simulate, clearSpotlight]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useVoice(): Voice { const c = useContext(Ctx); if (!c) throw new Error("useVoice outside VoiceProvider"); return c; }
