// ── VoiceDock — component 1 of 6: the ask field and push-to-talk, docked in the top bar
// Five states, each with its own word and motion: idle · listening (live
// waveform and transcript) · processing · speaking (equalizer) ·
// awaiting-confirmation. The same field takes a typed question, so nothing
// here needs a microphone.
import { useState } from "react";
import { Mic, Search } from "lucide-react";
import { useVoice } from "../engine/controller";

const WORD: Record<string, string> = {
  idle: "Hold Space",
  listening: "Listening",
  processing: "Thinking",
  speaking: "Speaking",
  "awaiting-confirmation": "Say confirm or cancel",
  unsupported: "No voice here",
};
const HINT: Record<string, string> = {
  idle: "Hold Space, or press and hold this button, and speak",
  listening: "Listening. Let go when you are done",
  processing: "Working out the answer",
  speaking: "Sage is speaking. Press to interrupt",
  "awaiting-confirmation": "Say confirm, edit or cancel",
  unsupported: "This browser has no speech recognition. Type your question instead",
};

export function VoiceDock() {
  const v = useVoice();
  const { phase, level, partial, transcript, pttHold, supported } = v;
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const listening = phase === "listening", speaking = phase === "speaking";
  const live = listening ? partial || "Listening…" : phase === "processing" ? "Thinking…" : "";
  const last = !live && !focused && !text && transcript ? transcript : "";

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (!q) return;
    setText("");
    (document.activeElement as HTMLElement | null)?.blur(); // so Space is push-to-talk again
    v.simulate(q);
  };

  return (
    <form className={`ask ${listening ? "is-live" : ""}`} role="search" onSubmit={submit}>
      <Search size={17} />
      <div className="ask-field">
        <input
          aria-label="Ask Sage a question" value={text} onChange={(e) => setText(e.target.value)}
          onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} autoComplete="off" spellCheck={false}
          placeholder={live || last ? "" : supported ? "Ask a question, or hold Space and speak" : "Type a question and press Enter"}
        />
        {(live || last) && <div className="ask-over">{live ? <span>{live}</span> : <><em>Asked:</em><span>{last}</span></>}</div>}
      </div>
      {listening && (
        <span className="bars" aria-hidden>
          {Array.from({ length: 12 }).map((_, i) => { const shape = 1 - (Math.abs(i - 5.5) / 5.5) * 0.6; const h = Math.max(3, Math.min(22, 3 + level * 40 * shape * (0.7 + ((i * 37) % 10) / 14))); return <i key={i} style={{ height: h }} />; })}
        </span>
      )}
      {speaking && <span className="bars" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <i key={i} className="eq" style={{ animationDelay: `${i * 0.09}s` }} />)}</span>}
      <button
        type="button" className="mic" disabled={!supported} aria-label={HINT[phase]} title={HINT[phase]}
        onPointerDown={(e) => { e.preventDefault(); pttHold ? v.start() : listening ? v.stop() : v.start(); }}
        onPointerUp={(e) => { e.preventDefault(); if (pttHold) v.stop(); }}
        onPointerLeave={() => { if (pttHold && listening) v.stop(); }}
      >
        {listening && <span className="ring" />}
        <Mic size={15} strokeWidth={2.2} />{WORD[phase]}
      </button>
    </form>
  );
}
