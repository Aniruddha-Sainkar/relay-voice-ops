// ── VoiceDock — component 1 of 6: the persistent push-to-talk pill ───────────
// Five states, each visually distinct and colored by the voice-state tokens:
// idle · listening (live waveform) · processing · speaking (equalizer) ·
// awaiting-confirmation (amber pulse + inline confirm/cancel).
import { Check, Mic, X } from "lucide-react";
import { useVoice } from "../engine/controller";

const LABEL: Record<string, string> = {
  idle: "Hold Space or press & hold the mic",
  listening: "Listening…",
  processing: "Thinking…",
  speaking: "Sage is speaking — press the mic to interrupt",
  "awaiting-confirmation": "Say “confirm”, “edit”, or “cancel”",
  unsupported: "Voice unavailable here — use the filters",
};
const COLOR: Record<string, string> = {
  idle: "var(--voice-idle)", listening: "var(--voice-listening)", processing: "var(--voice-processing)",
  speaking: "var(--voice-speaking)", "awaiting-confirmation": "var(--voice-awaiting)", unsupported: "var(--voice-idle)",
};

export function VoiceDock() {
  const v = useVoice();
  const { phase, level, partial, answer, action, pttHold, supported } = v;
  const listening = phase === "listening", speaking = phase === "speaking", awaiting = phase === "awaiting-confirmation";
  const text = listening && partial ? partial : awaiting && action ? action.title : speaking && answer ? answer : LABEL[phase];
  const color = COLOR[phase];

  return (
    <div style={{ position: "fixed", left: "50%", bottom: 22, transform: "translateX(-50%)", zIndex: 60, pointerEvents: "none" }}>
      <div className={`pop ${awaiting ? "awaiting-pulse" : ""}`} style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 12, padding: "8px 12px 8px 8px", background: "var(--surface)", border: `1px solid ${awaiting ? "#fcd34d" : "var(--line)"}`, borderRadius: 999, boxShadow: "0 10px 30px rgba(15,23,42,.14), 0 2px 8px rgba(15,23,42,.06)", minWidth: 380, maxWidth: 640 }}>
        <button
          aria-label={supported ? "Push to talk" : "Voice unavailable"} disabled={!supported}
          onPointerDown={(e) => { e.preventDefault(); pttHold ? v.start() : (listening ? v.stop() : v.start()); }}
          onPointerUp={(e) => { e.preventDefault(); if (pttHold) v.stop(); }}
          onPointerLeave={() => { if (pttHold && listening) v.stop(); }}
          style={{ position: "relative", width: 42, height: 42, borderRadius: 999, border: "none", cursor: supported ? "pointer" : "not-allowed", background: listening ? "var(--voice-listening)" : "var(--surface-2)", display: "grid", placeItems: "center", touchAction: "none", transition: "background var(--motion-fast) ease", flexShrink: 0 }}
        >
          {listening && <span className="ring" style={{ position: "absolute", inset: 0, borderRadius: 999, border: "2px solid var(--voice-listening)" }} />}
          <Mic size={19} color={listening ? "#fff" : supported ? "var(--ink)" : "var(--ink-4)"} />
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
          {listening && (
            <div style={{ display: "flex", alignItems: "center", gap: 3, height: 22 }}>
              {Array.from({ length: 12 }).map((_, i) => { const shape = 1 - Math.abs(i - 5.5) / 5.5 * .6; const h = Math.max(3, Math.min(22, 3 + level * 40 * shape * (0.7 + ((i * 37) % 10) / 14))); return <span key={i} style={{ width: 3, height: h, borderRadius: 3, background: "var(--voice-listening)", display: "block", transition: "height 80ms ease-out" }} />; })}
            </div>
          )}
          {speaking && <div style={{ display: "flex", alignItems: "center", gap: 3, height: 22 }}>{[0, 1, 2, 3, 4].map((i) => <span key={i} className="eq" style={{ width: 3, borderRadius: 3, background: "var(--voice-speaking)", display: "block", animationDelay: `${i * 0.09}s` }} />)}</div>}
          {phase === "processing" && <div style={{ display: "flex", gap: 4 }}>{[0, 1, 2].map((i) => <span key={i} className="dot" style={{ width: 6, height: 6, borderRadius: 999, background: "var(--voice-processing)", display: "block", animationDelay: `${i * .15}s` }} />)}</div>}
          <span style={{ fontSize: 13.5, color: listening && partial ? "var(--ink)" : "var(--ink-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={text}>{text}</span>
        </div>

        <span aria-hidden style={{ width: 8, height: 8, borderRadius: 999, background: color, boxShadow: `0 0 0 3px ${color}22`, flexShrink: 0 }} />

        {awaiting && action && (
          <div className="fade" style={{ display: "flex", gap: 6, flexShrink: 0 }}>
            <button className="btn btn-primary" style={{ padding: "6px 10px", fontSize: 12 }} onClick={v.confirm}><Check size={13} /> Confirm</button>
            <button className="btn btn-ghost" style={{ padding: "6px 8px" }} aria-label="Cancel" onClick={v.cancel}><X size={13} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
