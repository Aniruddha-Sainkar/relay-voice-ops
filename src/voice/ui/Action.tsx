// ── ActionCard + Preview — component 3 of 6: propose → confirm → re-verify ──
// Nothing commits on a single yes. The card proposes in plain language; the
// preview shows the exact editable draft and states that it will be logged;
// only a second explicit confirm mock-commits and writes the audit entry.
import { Mail, Send, X, ArrowRight, FileText } from "lucide-react";
import { useVoice } from "../engine/controller";

export function ActionCard() {
  const v = useVoice();
  if (!v.action || v.stage !== "card") return null;
  const a = v.action;
  return (
    <aside role="dialog" aria-label="Recommended action from Sage" className="slide-in-right card" style={{ position: "fixed", right: 22, bottom: 92, zIndex: 58, width: 360, padding: 16, borderColor: "#fcd34d", boxShadow: "var(--shadow-lg)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
        <span style={{ width: 28, height: 28, borderRadius: 8, background: "var(--warn-bg)", color: "var(--warn)", display: "grid", placeItems: "center" }}>{a.kind === "email" ? <Mail size={15} /> : <FileText size={15} />}</span>
        <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--warn)" }}>Sage suggests</span>
        <button aria-label="Dismiss" onClick={v.cancel} style={{ marginLeft: "auto", border: "none", background: "transparent", color: "var(--ink-4)", cursor: "pointer" }}><X size={16} /></button>
      </div>
      <div style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.3 }}>{a.title}</div>
      <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 4 }}>{a.rationale}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>{a.chips.map((c) => <span key={c} className="tag tag-muted">{c}</span>)}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 14 }}>
        <button className="btn btn-primary" onClick={v.confirm}>Review draft <ArrowRight size={14} /></button>
        <button className="btn btn-ghost" onClick={v.cancel}>Not now</button>
      </div>
      <div style={{ fontSize: 11.5, color: "var(--ink-4)", marginTop: 10 }}>Voice: {a.voiceHint}</div>
    </aside>
  );
}

export function PreviewModal() {
  const v = useVoice();
  if (!v.action || v.stage !== "preview") return null;
  const a = v.action;
  return (
    <div className="fade" onClick={v.cancel} style={{ position: "fixed", inset: 0, zIndex: 70, background: "rgba(15,23,42,.42)", backdropFilter: "blur(3px)", display: "grid", placeItems: "center", padding: 20 }}>
      <div role="dialog" aria-label="Review before sending" className="pop card" onClick={(e) => e.stopPropagation()} style={{ width: "100%", maxWidth: 620, padding: 0, overflow: "hidden", boxShadow: "var(--shadow-lg)" }}>
        <div style={{ padding: "14px 18px", borderBottom: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 30, height: 30, borderRadius: 8, background: "var(--primary-50)", color: "var(--primary-700)", display: "grid", placeItems: "center" }}>{a.kind === "email" ? <Mail size={16} /> : <FileText size={16} />}</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600, fontSize: 15 }}>{a.kind === "email" ? "Email draft" : "Carrier report"} — review before sending</div>
            <div style={{ fontSize: 12.5, color: "var(--ink-3)" }}>To: {a.recipient} · {a.recipientRole}</div>
          </div>
          <button aria-label="Close" onClick={v.cancel} style={{ border: "none", background: "transparent", color: "var(--ink-4)", cursor: "pointer" }}><X size={18} /></button>
        </div>
        <div style={{ padding: "12px 18px 0" }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-3)", marginBottom: 6 }}>Subject</div>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>{a.subject}</div>
          <textarea value={v.draft} onChange={(e) => v.setDraft(e.target.value)} rows={12} style={{ width: "100%", fontFamily: "var(--font-mono)", fontSize: 12.5, lineHeight: 1.55, padding: 12, borderRadius: 10, border: "1px solid var(--line)", background: "var(--surface-2)", color: "var(--ink)", resize: "vertical" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 18px 16px" }}>
          <span className="tag tag-info">This will be logged to the audit trail</span>
          <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
            <button className="btn btn-ghost" onClick={v.cancel}>Cancel</button>
            <button className="btn btn-primary" onClick={v.commit}><Send size={14} /> Send it</button>
          </div>
        </div>
      </div>
    </div>
  );
}
