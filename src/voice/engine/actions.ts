// ── Action drafts — proposals the human confirms twice before a mock-commit ──
import { distinctOwners, fmt, type Order } from "../../data/orders";
import { joinList, orders, type Words } from "./readback";

export type ActionKind = "email" | "report";
export type ProposedAction = {
  id: string; kind: ActionKind; title: string; rationale: string; voiceHint: string;
  recipient: string; recipientRole: string; subject: string; body: string; chips: string[];
};
let seq = 0;

const lines = (rows: Order[], max = 8) => {
  const l = rows.slice(0, max).map((o) => `  • ${o.id} — ${o.customer}, ${o.warehouse}, ship-by ${fmt(o.shipBy)}${o.block !== "none" ? ` (blocked: ${o.block})` : ""}`);
  if (rows.length > max) l.push(`  • …and ${rows.length - max} more`);
  return l.join("\n");
};

export function emailOwners(w: Words, affected: Order[]): ProposedAction {
  const owners = distinctOwners(affected);
  const n = affected.length, which = [orders(n, w), w.tail].filter(Boolean).join(" "), scope = [w.adj, w.tail].filter(Boolean).join(" ");
  return {
    id: `act_${++seq}`, kind: "email",
    title: `Email the ${owners.length === 1 ? "owner" : "owners"} of ${n === 1 ? "this order" : `these ${n} orders`}`,
    rationale: `${which} ${n === 1 ? "is" : "are"} past due and blocked on documents`,
    voiceHint: "say “draft the email” or “confirm”",
    recipient: owners.join(", ") || "Ops team", recipientRole: "Order coordinators",
    subject: `Action needed: ${which} past due, missing documents`,
    body: [`Hi ${joinList(owners) || "team"},`, ``, `The following ${n === 1 ? "order is" : "orders are"} past ship-by and still waiting on shipping documents:`, ``, lines(affected), ``, `Can you chase the paperwork today so these can ship? Reply here if any are already moving.`, ``, `Thanks,`, `Relay Operations (via Sage)`].join("\n"),
    chips: [`${n} ${n === 1 ? "order" : "orders"}`, `${owners.length} ${owners.length === 1 ? "owner" : "owners"}`, ...(scope ? [scope] : [])],
  };
}

export function reportToCarrier(carrier: string, summary: { pastDue: number; blocked: number }, affected: Order[]): ProposedAction {
  return {
    id: `act_${++seq}`, kind: "report",
    title: `Report this to ${carrier}`,
    rationale: `${summary.pastDue} past due · ${summary.blocked} on hold`,
    voiceHint: "say “confirm” to preview the report",
    recipient: `${carrier} account team`, recipientRole: "Carrier",
    subject: `Escalation: late pickups on ${affected.length} orders`,
    body: [`${carrier} account team — escalation from Relay Operations.`, ``, `• Past ship-by awaiting pickup: ${summary.pastDue}`, `• Orders currently on hold: ${summary.blocked}`, ``, `Representative orders:`, lines(affected), ``, `Requesting a recovery plan and pickup slots for the above by end of day.`, ``, `— via Sage`].join("\n"),
    chips: [`${summary.pastDue} past due`, carrier],
  };
}
