// ── AuditDrawer (5 of 6) + HelpPopover (6 of 6) + the color and icon key ─────
import { useState } from "react";
import { Bug, Eye, MessageSquare, Mic, ScrollText, TriangleAlert, X } from "lucide-react";
import { PRIORITIES, STATUSES } from "../../data/orders";
import { BLOCK, PriorityMark, STATUS_ICON, StatusTag } from "../../ui/Board";
import { INTENT_EXAMPLES } from "../intent/schema";
import { useVoice } from "../engine/controller";
import { fmtDuration } from "../engine/savings";

function Sheet({ title, icon, onClose, children, width = 440 }: { title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode; width?: number }) {
  return (
    <div className="scrim fade" onClick={onClose}>
      <aside role="dialog" aria-modal="true" aria-label={title} className="sheet slide-in-right" style={{ width }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">{icon}{title}<button className="icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
        <div className="sheet-b">{children}</div>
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
      <div className="stats">
        {[["Questions answered", String(v.stats.queries)], ["Actions drafted", String(v.stats.drafted)], ["Time saved, modeled", fmtDuration(v.stats.secondsSaved)]].map(([l, n]) => (
          <div key={l}><div className="lbl">{l}</div><b>{n}</b></div>
        ))}
      </div>
      <div className="seg" role="group" aria-label="Which log to show">
        <button className={tab === "audit" ? "on" : ""} aria-pressed={tab === "audit"} onClick={() => setTab("audit")}><ScrollText size={15} />Confirmed actions {v.audit.length}</button>
        <button className={tab === "unknown" ? "on" : ""} aria-pressed={tab === "unknown"} onClick={() => setTab("unknown")}><Bug size={15} />Not understood {v.unknowns.length}</button>
      </div>
      {tab === "audit" ? (
        v.audit.length === 0 ? <p className="note">No confirmed actions yet. Every action you send lands here with who, what and when, the words that were said, and how Sage read them.</p> :
        v.audit.map((e) => (
          <div key={e.id} className="entry">
            <div className="entry-top"><span>{e.at}</span><span>Jordan Reyes, {e.actor}</span></div>
            <b>{e.action}</b>
            <p>Said: “{e.transcript}”</p>
            <pre>{JSON.stringify(e.intent)}</pre>
          </div>
        ))
      ) : (
        v.unknowns.length === 0 ? <p className="note">Nothing so far. Every sentence Sage could not place is logged here. This list is the plan for what it should learn next.</p> :
        v.unknowns.map((u, i) => <div key={i} className="unknown"><span>{u.at}</span>“{u.transcript}”</div>)
      )}
    </Sheet>
  );
}

/** Generated from the intent schema — it cannot drift from what the parser accepts. */
export function HelpPopover() {
  const v = useVoice();
  if (!v.helpOpen) return null;
  return (
    <Sheet title="What you can ask Sage" icon={<Mic size={18} />} onClose={() => v.setHelpOpen(false)}>
      <p className="note">Hold <kbd>Space</kbd> or the microphone button and speak. You can start with “Sage”, but you never have to. Press any example to run it.</p>
      {INTENT_EXAMPLES.map((g) => (
        <div key={g.group}>
          <h3>{g.group}</h3>
          <div className="starts">
            {g.examples.map((e) => <button key={e} onClick={() => { v.setHelpOpen(false); v.simulate(e); }}><MessageSquare size={15} />{e}</button>)}
          </div>
        </div>
      ))}
    </Sheet>
  );
}

/** One meaning per color and one thing per icon, written down where people can find it. */
export function LegendDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  const STATUS_MEANS: Record<string, string> = {
    Open: "Received, not picked yet", Picking: "Being picked in the warehouse", Packed: "Packed, waiting for the carrier",
    Shipped: "Left the dock", Delivered: "Arrived at the customer", "On hold": "Stopped until the block is cleared",
  };
  return (
    <Sheet title="Colors and icons" icon={<Eye size={18} />} onClose={onClose} width={420}>
      <h3>Colors</h3>
      <div className="key">
        <span className="late"><TriangleAlert size={20} strokeWidth={2} /></span><span>Red: past the ship-by date and not shipped. Nothing else is red.</span>
        <StatusTag status="On hold" block="docs" /><span>Amber: blocked. On hold, or waiting on documents, credit or stock.</span>
        <span className="swatch" style={{ background: "var(--act)", borderColor: "var(--act)" }} /><span>Petrol: what you can press, and what is selected.</span>
      </div>
      <h3>Status</h3>
      <div className="key">
        {STATUSES.filter((s) => s !== "On hold").map((s) => { const I = STATUS_ICON[s]; return [<span key={s} className="swatch"><I size={16} /></span>, <span key={`${s}-t`}>{s}: {STATUS_MEANS[s].toLowerCase()}</span>]; })}
      </div>
      <h3>Blocked on</h3>
      <div className="key">
        {(Object.keys(BLOCK) as (keyof typeof BLOCK)[]).map((b) => { const I = BLOCK[b].icon; return [<span key={b} className="swatch"><I size={16} /></span>, <span key={`${b}-t`}>{b === "docs" ? "Shipping documents are missing" : b === "credit" ? "The customer is on credit hold" : "Waiting for stock"}</span>]; })}
      </div>
      <h3>Priority</h3>
      <div className="key">
        {PRIORITIES.map((p) => [<PriorityMark key={p} priority={p} />, <span key={`${p}-t`}>{p === "Critical" ? "Ships before everything else" : p === "Priority" ? "Ships before standard orders" : "Ships in order of ship-by date"}</span>])}
      </div>
      <h3>When Sage speaks</h3>
      <p className="note">The page dims and a white ring sits on the part Sage is talking about. Press Esc or click anywhere to clear it.</p>
    </Sheet>
  );
}
