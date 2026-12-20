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

import type { Refusal } from "../intent/schema";

export const PERSONA = {
  name: "Sage",
  role: "a calm, precise operations analyst",
  rate: 1.03,
  /** Every recovery line, in one place. */
  recovery: {
    unknown: (hint: string) => `I didn't catch that. Try “${hint}”, or use the filters.`,
    didYouMean: (guess: string) => `Did you mean ${guess}?`,
    lost: () => `I heard something but couldn't map it. Here's the transcript — say it once more, or tap a filter.`,
    /** Sage understood, and it is not on the menu. Say which part, then what does work. */
    refuse: (r: Refusal) =>
      r.why === "cannot" ? `I can't ${r.word} orders. I can show them to you, or draft an email to the owners.`
      : r.why === "leave_out" ? `I can't leave things out yet. Say what you want to see, or use the filters.`
      : r.why === "one_warehouse" ? `I can show one warehouse at a time. Name one, or ask me to compare them.`
      : `I don't know a warehouse called ${r.word}. There is Reno, Memphis, Newark and Dallas.`,
    nothingToConfirm: () => `Nothing to confirm right now.`,
    cancelled: () => `Cancelled.`,
    notReady: () => `The board isn't ready yet.`,
  },
  confirm: {
    preview: (kind: "email" | "report") => (kind === "email" ? `Here's the draft. Review it, then say send it to log it.` : `Here's the report. Review it, then say send it to log it.`),
    committed: () => `Saved to the outbox. It's in the audit log.`,
  },
} as const;

export const joinList = (xs: string[]) => (xs.length <= 1 ? xs[0] ?? "" : xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")}, and ${xs[xs.length - 1]}`);

/** "30 at DC-02 and 22 at DC-01". With more than two places it says "30 of them at", because the two numbers do not add up to the total. */
export const splitPhrase = (split: { warehouse: string; count: number }[]) => {
  const top = split.slice(0, 2).filter((s) => s.count > 0);
  return joinList(top.map((s, i) => `${s.count}${i === 0 && split.length > 2 ? " of them" : ""} at ${s.warehouse}`));
};

/** The active filters as words: "critical electronics" goes before the noun, "at DC-02 with Bluebird Express" after it. */
export type Words = { adj: string; tail: string };
export const orders = (n: number, w: Words, extra = "") => `${n} ${[extra, w.adj, n === 1 ? "order" : "orders"].filter(Boolean).join(" ")}`;
const at = (w: Words) => (w.tail ? ` ${w.tail}` : "");
const about = (w: Words) => `${w.adj ? ` for ${w.adj} orders` : ""}${at(w)}`;
const be = (n: number) => (n === 1 ? "is" : "are");
const without = (w: Words, word: string): Words => ({ adj: w.adj.replace(word, "").replace(/\s+/g, " ").trim(), tail: w.tail.replace(word, "").replace(/\s+/g, " ").trim() });

export const T = {
  pastDue: (n: number, w: Words, split: string, blockedDocs: number) => {
    let s = `${orders(n, w, "past-due")}${at(w)}${split ? `, ${split}` : ""}.`;
    if (blockedDocs > 0) s += ` ${blockedDocs} ${be(blockedDocs)} blocked on documents. Want me to draft an email to the owners?`;
    else if (n > 0) s += ` None are blocked on documents.`;
    return s;
  },
  dueToday: (n: number, w: Words) => `${orders(n, w)} ${be(n)} due to ship today${at(w)}.`,
  filtered: (w: Words, open: number, pastDue: number, blocked: number) =>
    `Showing ${w.adj || w.tail ? `${w.adj ? `${w.adj} ` : ""}orders${at(w)}` : "everything"}. ${open} open, ${pastDue} past due, ${blocked} on hold.`,
  kpi: {
    // The first number is the one on the lit card. The week comes second, with its own name.
    onTime: (w: Words, all: number, week: number, dir: string) => `On-time shipping${about(w)} is ${all}%. The last seven days were ${week}%, ${dir}.`,
    cycle: (w: Words, d: number) => `Average cycle time${about(w)} is ${d} days, order to ship.`,
    blocked: (w: Words, docs: number, credit: number, stock: number) => { const n = docs + credit + stock, x = without(w, "on hold"); return `${orders(n, x)} ${be(n)} on hold${at(x)}: ${docs} on documents, ${credit} on credit, ${stock} waiting for stock.`; },
    held: (w: Words, n: number, why: string, all: number) => `${orders(n, w)} ${be(n)} ${why}${at(w)}. ${all} ${be(all)} on hold in all.`,
    open: (w: Words, open: number, pastDue: number) => `${orders(open, w)} ${be(open)} open${at(w)}, ${pastDue} of them past due.`,
    shipped: (w: Words, n: number) => { const x = without(w, "shipped"); return `${orders(n, x)} shipped in the last 24 hours${at(x)}.`; },
    critical: (w: Words, n: number) => `${orders(n, without(w, "critical"), "critical")} ${be(n)} open${at(w)}.`,
    backorders: (w: Words, n: number) => `${orders(n, w)} ${be(n)} waiting for stock${at(w)}.`,
    pastDue: (w: Words, n: number, split: string) => `${orders(n, w)} ${be(n)} past due${at(w)}${split ? `, ${split}` : ""}.`,
  },
  risk: (pastDue: number, split: string, blockedDocs: number, critical: number, proposal: string) =>
    [`${pastDue} ${pastDue === 1 ? "order is" : "orders are"} past due${split ? `, ${split}` : ""}.`, `${blockedDocs} ${blockedDocs === 1 ? "order is" : "orders are"} blocked on documents and ${critical} critical ${critical === 1 ? "order is" : "orders are"} still open.`, proposal].filter(Boolean).join(" "),
  /** Answers the question that was asked: the most late orders first, the best on-time rate first, the slowest named as slowest. */
  compare: (kpi: "on_time" | "cycle_time" | "past_due", best: { names: string[]; v: number }, worst: { names: string[]; v: number }) => {
    const b = joinList(best.names), w = joinList(worst.names), one = (x: { names: string[] }, a: string, many: string) => (x.names.length === 1 ? a : many);
    if (kpi === "on_time") return `${b} ${one(best, "ships", "ship")} on time most often, ${best.v}%. ${w} ${one(worst, "is", "are")} last with ${worst.v}%.`;
    if (kpi === "cycle_time") return `${b} ${one(best, "is", "are")} fastest, ${best.v} days from order to ship. ${w} ${one(worst, "is", "are")} slowest with ${worst.v}.`;
    return `${w} ${one(worst, "has", "have")} the most past-due orders, ${worst.v}. ${b} ${one(best, "has", "have")} the fewest, ${best.v}${one(best, "", " each")}.`;
  },
  order: (id: string, customer: string, status: string, wh: string, shipBy: string, block: string) =>
    `Order ${id} for ${customer}: ${status} at ${wh}, ship-by ${shipBy}${block !== "none" ? `, blocked on ${block}` : ""}.`,
  reset: () => `Filters cleared. Showing everything.`,
  help: () => `Here's what you can ask. I've opened the list.`,
};
