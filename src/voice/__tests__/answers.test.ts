// ── The number Sage says has to be the number on the card ────────────────────
// Plain questions a newcomer asks in the first minute. Each answer is compared
// with the same figure computed from the orders, the way the card computes it.
import { describe, expect, it } from "vitest";
import { applyFilter, compareBy, computeKpis, dueToday, EMPTY_FILTER, ORDERS, type Filter } from "../../data/orders";
import { fulfill } from "../engine/fulfillment";
import { PERSONA } from "../engine/readback";
import { parse } from "../intent/parser";
import { CONFIDENCE, INTENT_EXAMPLES } from "../intent/schema";

const rows = (f: Partial<Filter> = {}) => applyFilter(ORDERS, { ...EMPTY_FILTER, ...f });
const card = (f: Partial<Filter> = {}) => computeKpis(rows(f));
function ask(u: string) {
  const p = parse(u);
  if (p.intent.type === "unknown") return { p, says: p.intent.refusal ? PERSONA.recovery.refuse(p.intent.refusal) : "" };
  return { p, says: fulfill(p.intent, { ...EMPTY_FILTER }, { set() {}, reset() {} }).answer };
}

const NUMBERS: [string, number][] = [
  ["how many open orders do we have", card().open],
  ["how many orders are open", card().open],
  ["open orders", card().open],
  ["how many orders do we have", card().open],
  ["how many orders have not shipped yet", card().open],
  ["how many orders haven't shipped in Dallas", card({ warehouse: "DC-04" }).open],
  ["what is open in Dallas", card({ warehouse: "DC-04" }).open],
  ["how many orders are late", card().pastDue],
  ["how many orders are late in Reno", card({ warehouse: "DC-01" }).pastDue],
  ["how many orders missed their ship by date in Memphis", card({ warehouse: "DC-02" }).pastDue],
  ["how many electronics orders are late in Memphis", card({ warehouse: "DC-02", line: "Electronics" }).pastDue],
  ["overdue auto parts orders in Reno", card({ warehouse: "DC-01", line: "Automotive" }).pastDue],
  ["how many orders are on hold", card().exceptions],
  ["how many orders are on hold in Dallas", card({ warehouse: "DC-04" }).exceptions],
  ["how many orders are blocked on documents", card().blockedDocs],
  ["how many orders at Newark are on hold because of documents", card({ warehouse: "DC-03" }).blockedDocs],
  ["how many orders are on credit hold", card().creditHolds],
  ["how many critical orders", card().critical],
  ["how many critical orders are still open with Bluebird Express", card({ carrier: "Bluebird Express" }).critical],
  ["how many critical orders still have to ship with Harbor Logistics", card({ carrier: "Harbor Logistics" }).critical],
  ["how many orders are waiting for stock in Memphis", card({ warehouse: "DC-02" }).backorders],
  ["how many orders in Memphis are out of stock", card({ warehouse: "DC-02" }).backorders],
  ["how many orders shipped today", card().shipped24h],
  ["how many orders shipped in Reno", card({ warehouse: "DC-01" }).shipped24h],
  ["how many orders are due today", dueToday(rows()).length],
];

describe("the first number in the answer is the number on the card", () => {
  for (const [u, n] of NUMBERS) it(`"${u}" is ${n}`, () => expect(ask(u).says.match(/\d+/)?.[0]).toBe(String(n)));
  it("on-time: the lit card first, then the week by name", () => expect(ask("what is our on time percentage").says).toMatch(new RegExp(`^On-time shipping is ${card().onTimePct}%\\. The last seven days were \\d+%`)));
  it("how long an order takes", () => expect(ask("how long does an order take in Dallas").says).toContain(`${card({ warehouse: "DC-04" }).avgCycle} days`));
});

describe("comparisons answer the question that was asked", () => {
  const best = (d: "warehouse" | "carrier" | "line", k: "on_time" | "cycle_time" | "past_due") => compareBy(ORDERS, d, k).rows;
  it("the most late orders come first", () => { const r = best("warehouse", "past_due"); expect(ask("which warehouse has the most late orders").says).toMatch(new RegExp(`^${r[r.length - 1].key} .* has the most past-due orders, ${r[r.length - 1].value}`)); });
  for (const u of ["which carrier is the most punctual", "what carrier has the best on time percentage", "best carrier for on time"]) it(`"${u}"`, () => expect(ask(u).says).toMatch(new RegExp(`^${best("carrier", "on_time")[0].key} ships on time most often`)));
  it("two warehouses can share a place", () => expect(ask("which warehouse has the most late orders").says).toContain("DC-04 Dallas and DC-03 Newark have the fewest, 9 each"));
  for (const u of ["which carrier is worst", "what is the worst warehouse"]) it(`"${u}" does not say worst at what, so it asks`, () => { const c = ask(u).p.confidence; expect(c).toBeLessThan(CONFIDENCE.SURE); expect(c).toBeGreaterThanOrEqual(CONFIDENCE.UNSURE); });
});

describe("what it cannot do, it says", () => {
  const NO: [string, RegExp][] = [
    ["delete all late orders", /can't delete orders/],
    ["cancel order RO-48120", /can't cancel orders/],
    ["ship everything from Memphis", /can't ship orders/],
    ["change the priority of that order", /can't change orders/],
    ["show me everything except Memphis", /can't leave things out/],
    ["how many orders are not late", /can't leave things out/],
    ["how many orders are late in Memphis and Reno", /one warehouse at a time/],
    ["how many orders are late in Boston", /don't know a warehouse called Boston/],
    ["open order 99999", /can't find RO-99999/],
  ];
  for (const [u, re] of NO) it(`"${u}"`, () => expect(ask(u).says).toMatch(re));
  for (const u of ["cancel", "clear filters", "remove all filters", "never mind", "help", "show me everything", "email the owners"]) it(`"${u}" still works`, () => expect(ask(u).p.intent.type).not.toBe("unknown"));
  for (const u of ["late orders in the last week", "update me on late orders", "what is at risk", "critical orders in picking"]) it(`"${u}" is not refused`, () => expect((ask(u).p.intent as { refusal?: unknown }).refusal).toBeUndefined());
});

describe("sentences a person could say", () => {
  const ALL = ["how many orders are on hold", "critical orders with Bluebird Express", "electronics at Dallas", "packed orders with harbor logistics", "medical supply orders on hold", "how many shipped in the last 24 hours", "orders at location one", "how many critical orders", "What needs my attention today?"];
  for (const u of ALL) it(`"${u}"`, () => expect(ask(u).says).not.toMatch(/on on|to at|open critical|on open|on shipped|  | —/));
});

describe("the help panel promises nothing the parser cannot do", () => {
  for (const g of INTENT_EXAMPLES) for (const u of g.examples) it(`"${u}"`, () => { const p = parse(u); expect(g.intents).toContain(p.intent.type); expect(p.confidence).toBeGreaterThanOrEqual(CONFIDENCE.SURE); });
});
