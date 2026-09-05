// ── Read-back templates + persona: the "typography" of the voice layer ───────
// BEFORE this file existed, sentences like `"14 past due orders at DC-02"` were
// string literals scattered across handlers — the conversational equivalent of
// hex codes hardcoded in forty files. Now every spoken/written line comes from
// one place, follows one persona, and obeys the same writing rules:
//
//   1. Lead with the number, then the exception, then stop.
//   2. Max three sentences, one breath each. Counts and names only — never rows.
//   3. Consequential proposals always end in a yes/no question.
//   4. Terse and operational. No "Sure!", no apologies, no chit-chat.

export const PERSONA = {
  name: "Sage",
  role: "a calm, precise operations analyst",
  rate: 1.03,
  /** Every recovery line, in one place. */
  recovery: {
    unknown: (hint: string) => `I didn't catch that. Try “${hint}”, or use the filters.`,
    didYouMean: (guess: string) => `Did you mean ${guess}?`,
    lost: () => `I heard something but couldn't map it. Here's the transcript — say it once more, or tap a filter.`,
    nothingToConfirm: () => `Nothing to confirm right now.`,
    cancelled: () => `Cancelled.`,
    notReady: () => `The board isn't ready yet.`,
  },
  confirm: {
    preview: (kind: "email" | "report") => (kind === "email" ? `Here's the draft. Review it, then say send it to log it.` : `Here's the report. Review it, then say send it to log it.`),
    committed: () => `Saved to the outbox. It's in the audit log.`,
  },
} as const;

const plural = (n: number, s: string, p = s + "s") => `${n} ${n === 1 ? s : p}`;
export const joinList = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`);

/** "nine at DC-02, five at DC-01" */
export const splitPhrase = (split: { warehouse: string; count: number }[], max = 3) =>
  joinList(split.slice(0, max).filter((s) => s.count > 0).map((s) => `${s.count} at ${s.warehouse}`));

export const T = {
  pastDue: (n: number, scope: string, split: string, blockedDocs: number) => {
    let s = `${plural(n, "past-due order")}${scope ? ` ${scope}` : ""}${split ? ` — ${split}` : ""}.`;
    if (blockedDocs > 0) s += ` ${blockedDocs} ${blockedDocs === 1 ? "is" : "are"} blocked on documents. Want me to draft an email to the owners?`;
    else if (n > 0) s += ` None are blocked on documents.`;
    return s;
  },
  filtered: (scope: string, open: number, pastDue: number, blocked: number) =>
    `Filtered to ${scope}. ${plural(open, "open order")} — ${pastDue} past due, ${blocked} blocked.`,
  kpi: {
    onTime: (scope: string, pct: number, dir: string) => `On-time shipping${scope} is ${pct}%, ${dir}.`,
    cycle: (scope: string, d: number) => `Average cycle time${scope} is ${d} days, order to ship.`,
    blocked: (scope: string, docs: number, credit: number, stock: number) => `${plural(docs + credit + stock, "order is", "orders are")} on hold${scope} — ${docs} on documents, ${credit} on credit, ${stock} backordered.`,
    open: (scope: string, open: number, pastDue: number) => `${plural(open, "open order")}${scope}, ${pastDue} past due.`,
    shipped: (scope: string, n: number) => `${plural(n, "order")} shipped${scope} in the last 24 hours.`,
    critical: (scope: string, n: number) => `${plural(n, "critical order is", "critical orders are")} open${scope}.`,
    backorders: (scope: string, n: number) => `${plural(n, "order is", "orders are")} backordered${scope}.`,
    pastDue: (scope: string, n: number, split: string) => `${plural(n, "order is", "orders are")} past due${scope}${split ? ` — ${split}` : ""}.`,
  },
  risk: (pastDue: number, split: string, blockedDocs: number, critical: number, proposal: string) =>
    [`${plural(pastDue, "order is", "orders are")} past due${split ? ` — ${split}` : ""}.`, `${blockedDocs} blocked on documents; ${critical} critical still open.`, proposal].filter(Boolean).join(" "),
  compare: (kpiWord: string, dimWord: string, best: string, worst: string, gap: string) => `Comparing ${kpiWord} by ${dimWord}: ${best}, ${worst} — a ${gap}.`,
  order: (id: string, customer: string, status: string, wh: string, shipBy: string, block: string) =>
    `Order ${id} for ${customer}: ${status} at ${wh}, ship-by ${shipBy}${block !== "none" ? `, blocked on ${block}` : ""}.`,
  reset: () => `Filters cleared. Showing everything.`,
  help: () => `Here's what you can ask. I've opened the list.`,
};
