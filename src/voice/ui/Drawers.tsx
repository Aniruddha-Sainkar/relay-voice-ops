// ── AuditDrawer (5 of 6) + HelpPopover (6 of 6) ──────────────────────────────
import { useState } from "react";
import { X, ScrollText, Bug, Sparkles } from "lucide-react";
import { INTENT_EXAMPLES } from "../intent/schema";
import { useVoice } from "../engine/controller";
import { fmtDuration } from "../engine/savings";

function Sheet({ title, icon, onClose, children, width = 440 }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div className="fade" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 65, background: "rgba(15,23,42,.32)" }}>
      <aside role="dialog" aria-label={title} className="slide-in-right" onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: 0, right: 0, bottom: 0, width, background: "var(--surface)", boxShadow: "var(--shadow-lg)", display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 18px", borderBottom: "1px solid var(--line)" }}>
          <span style={{ color: "var(--primary-700)" }}>{icon}</span><div style={{ fontWeight: 600, fontSize: 15, flex: 1 }}>{title}</div>
          <button aria-label="Close" onClick={onClose} style={{ border: "none", background: "transparent", color: "var(--ink-4)", cursor: "pointer" }}><X size={18} /></button>
        </div>
        <div style={{ overflowY: "auto", padding: 18, flex: 1 }}>{children}</div>
      </aside>
    </div>
  );
}

/** Audit + session ROI — the number stakeholders screenshot. Also hosts the unknown-intent log. */
export function AuditDrawer() {
  const v = useVoice();
  const [tab, setTab] = useState<"audit" | "unknown">("audit");
  if (!v.auditOpen) return null;
  return (
    <Sheet title="Audit log" icon={<ScrollText size={18} />} onClose={() => v.setAuditOpen(false)}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8, marginBottom: 16 }}>
        {[["Queries answered", String(v.stats.queries)], ["Actions drafted", String(v.stats.drafted)], ["Time saved · modeled", fmtDuration(v.stats.secondsSaved)]].map(([l, n]) => (
          <div key={l} className="card" style={{ padding: "10px 12px" }}><div style={{ fontSize: 11.5, color: "var(--ink-3)" }}>{l}</div><div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 2 }}>{n}</div></div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
        {(["audit", "unknown"] as const).map((t) => <button key={t} className="chip" onClick={() => setTab(t)} style={{ background: tab === t ? "var(--primary-50)" : undefined, borderColor: tab === t ? "var(--primary-200)" : undefined, color: tab === t ? "var(--primary-700)" : undefined }}>{t === "audit" ? "Confirmed actions" : <><Bug size={12} /> Unknown intents ({v.unknowns.length})</>}</button>)}
      </div>
      {tab === "audit" ? (
        v.audit.length === 0 ? <p style={{ color: "var(--ink-3)", fontSize: 13 }}>No confirmed actions yet. Every commit lands here with who, what, when — and the exact utterance and parsed intent that led to it.</p> :
        v.audit.map((e) => (
          <div key={e.id} className="card" style={{ padding: 12, marginBottom: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--ink-3)" }}><span>{e.at}</span><span className="tag tag-ok">{e.actor}</span></div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 6 }}>{e.action}</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-2)", marginTop: 4 }}>Utterance: “{e.transcript}”</div>
            <pre className="mono" style={{ margin: "8px 0 0", fontSize: 11, background: "var(--surface-2)", padding: 8, borderRadius: 8, overflowX: "auto" }}>{JSON.stringify(e.intent)}</pre>
          </div>
        ))
      ) : (
        v.unknowns.length === 0 ? <p style={{ color: "var(--ink-3)", fontSize: 13 }}>Nothing unrecognized yet. Every utterance the parser couldn't map is logged here — this list is the roadmap for the next intents.</p> :
        v.unknowns.map((u, i) => <div key={i} style={{ fontSize: 13, padding: "8px 0", borderBottom: "1px solid var(--line-2)" }}><span style={{ color: "var(--ink-4)", marginRight: 8 }}>{u.at}</span>“{u.transcript}”</div>)
      )}
    </Sheet>
  );
}

/** Generated from the intent schema — it cannot drift from what the parser accepts. */
export function HelpPopover() {
  const v = useVoice();
  if (!v.helpOpen) return null;
  return (
    <Sheet title="Things you can ask Sage" icon={<Sparkles size={18} />} onClose={() => v.setHelpOpen(false)}>
      <p style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 0 }}>Hold <b>Space</b> (or the mic) and speak. You can start with “Sage, …” but you never have to. Tap any example to run it.</p>
      {INTENT_EXAMPLES.map((g) => (
        <div key={g.group} style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--ink-3)", marginBottom: 6 }}>{g.group} <span className="mono" style={{ fontWeight: 500, textTransform: "none", letterSpacing: 0, color: "var(--ink-4)" }}>· {g.intents.join(" · ")}</span></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {g.examples.map((e) => <button key={e} className="chip" onClick={() => { v.setHelpOpen(false); v.simulate(e); }} style={{ justifyContent: "flex-start", padding: "7px 10px", fontSize: 13 }}>“{e}”</button>)}
          </div>
        </div>
      ))}
    </Sheet>
  );
}
