// ── ActionCard + Preview — component 3 of 6: propose → confirm → re-verify ──
// Nothing commits on a single yes. The card proposes in plain language, in the
// Sage panel under the answer; the preview shows the exact editable draft and
// states that it will be logged; only a second explicit confirm mock-commits
// and writes the audit entry.
import { FileText, Lightbulb, Mail, ScrollText, Send, X } from "lucide-react";
import { Face } from "../../ui/Face";
import { useVoice } from "../engine/controller";
import type { ProposedAction } from "../engine/actions";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** An email goes to named order owners; a report goes to a carrier's team. */
function Recipients({ a, size }: { a: ProposedAction; size: number }) {
  const people = a.kind === "email" && a.recipient !== "Ops team" ? a.recipient.split(", ") : [];
  if (!people.length) return <span>{a.recipient}</span>;
  return <>{people.map((p) => <span key={p} className="who"><Face name={p} size={size} />{p}</span>)}</>;
}

export function ActionCard() {
  const v = useVoice();
  if (!v.action || v.stage !== "card") return null;
  const a = v.action;
  return (
    <div role="group" aria-label="Suggested action from Sage" className="rise" key={a.id}>
      <div className="sep" />
      <div className="sugg-l"><Lightbulb size={16} />Suggestion</div>
      <p className="sugg-t">{a.title}</p>
      <div className="rows">
        <div><span className="k">Why</span><span>{cap(a.rationale)}</span></div>
        <div><span className="k">To</span><Recipients a={a} size={22} /></div>
      </div>
      <div className="acts">
        <button className="btn btn-primary" onClick={v.confirm}>{a.kind === "email" ? <Mail size={17} /> : <FileText size={17} />}Review draft</button>
        <button className="btn" onClick={v.cancel}>Not now</button>
      </div>
      <p className="note">Nothing is sent until you have read the draft. By voice: {a.voiceHint}.</p>
    </div>
  );
}

export function PreviewModal() {
  const v = useVoice();
  if (!v.action || v.stage !== "preview") return null;
  const a = v.action;
  return (
    <div className="modal-scrim fade" onClick={v.cancel}>
      <div role="dialog" aria-modal="true" aria-label="Review before sending" className="modal pop" onClick={(e) => e.stopPropagation()}>
        <div className="modal-h">
          {a.kind === "email" ? <Mail size={20} /> : <FileText size={20} />}
          <div>
            <b>{a.kind === "email" ? "Email draft" : "Carrier report"}: review before sending</b>
            <div className="to">To <Recipients a={a} size={22} /><span>({a.recipientRole.toLowerCase()})</span></div>
          </div>
          <button className="icon-btn" aria-label="Close" onClick={v.cancel}><X size={18} /></button>
        </div>
        <div className="modal-b">
          <div className="lbl">Subject</div>
          <p className="subj">{a.subject}</p>
          <label className="lbl" htmlFor="sage-draft">Message, you can edit it</label>
          <textarea id="sage-draft" value={v.draft} onChange={(e) => v.setDraft(e.target.value)} rows={12} />
        </div>
        <div className="modal-f">
          <span className="note"><ScrollText size={15} />Sending writes this to the audit log.</span>
          <div className="acts">
            <button className="btn" onClick={v.cancel}>Cancel</button>
            <button className="btn btn-primary" onClick={v.commit}><Send size={16} />Send it</button>
          </div>
        </div>
      </div>
    </div>
  );
}
