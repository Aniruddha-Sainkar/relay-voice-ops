// ── Table-driven parser tests: the contract is testable against mishears ────
import { describe, expect, it } from "vitest";
import { parse } from "../intent/parser";
import { CONFIDENCE } from "../intent/schema";

type Case = { u: string; expect: Record<string, unknown>; note?: string; unsure?: boolean };
const CASES: Case[] = [
  // hero flows
  { u: "Sage, show me past due orders for DC-02", expect: { type: "filter", warehouse: "DC-02", due: "past_due" }, note: "hero 1 + vocative" },
  { u: "show me past due orders for dc-02", expect: { type: "filter", warehouse: "DC-02", due: "past_due" } },
  { u: "What needs my attention today?", expect: { type: "query_risk" } },
  { u: "How's on-time shipping trending for priority orders?", expect: { type: "query_kpi", kpi: "on_time", priority: "Priority" } },
  { u: "Compare cycle time across warehouses", expect: { type: "compare", dimension: "warehouse", kpi: "cycle_time" } },
  { u: "Draft that email", expect: { type: "action_confirm" } },
  { u: "Send it", expect: { type: "action_confirm" } },
  { u: "Report this to Bluebird Express", expect: { type: "action_confirm" } },
  // filters
  { u: "critical orders at Newark", expect: { type: "filter", priority: "Critical", warehouse: "DC-03" }, note: "city → DC" },
  { u: "filter to bluebird express", expect: { type: "filter", carrier: "Bluebird Express" } },
  { u: "medical supply orders on hold", expect: { type: "filter", line: "Medical Supply", status: "On hold" } },
  { u: "show me orders shipped in the last 24 hours", expect: { type: "filter", due: "shipped_24h" } },
  { u: "electronics at Dallas", expect: { type: "filter", line: "Electronics", warehouse: "DC-04" } },
  { u: "packed orders with harbor logistics", expect: { type: "filter", status: "Packed", carrier: "Harbor Logistics" } },
  // KPI questions
  { u: "how many orders are blocked on documents", expect: { type: "query_kpi", kpi: "blocked" } },
  { u: "what's our average cycle time", expect: { type: "query_kpi", kpi: "cycle_time" } },
  { u: "how many shipped in the last 24 hours", expect: { type: "query_kpi", kpi: "shipped" } },
  { u: "how many past due orders at Memphis", expect: { type: "query_kpi", kpi: "past_due", warehouse: "DC-02" } },
  { u: "how many critical orders are open", expect: { type: "query_kpi", kpi: "critical" } },
  { u: "what's the backlog at reno", expect: { type: "query_kpi", kpi: "open", warehouse: "DC-01" } },
  // compare
  { u: "compare on-time by carrier", expect: { type: "compare", dimension: "carrier", kpi: "on_time" } },
  { u: "which product line has the most past due", expect: { type: "compare", dimension: "line", kpi: "past_due" } },
  // housekeeping
  { u: "clear filters", expect: { type: "reset" } },
  { u: "start over", expect: { type: "reset" } },
  { u: "what can I ask?", expect: { type: "help" } },
  { u: "open order RO-48120", expect: { type: "drill_order", orderId: "RO-48120" } },
  { u: "cancel", expect: { type: "action_cancel" } },
  { u: "edit that", expect: { type: "action_edit" } },
  { u: "yes", expect: { type: "action_confirm" } },
  // STT mishears — the article's "testable against misheard phrasings"
  { u: "show me past do orders for dee see two", expect: { type: "filter", warehouse: "DC-02", due: "past_due" }, note: "past do / dee see two" },
  { u: "passed due at d c three", expect: { type: "filter", warehouse: "DC-03", due: "past_due" }, note: "passed due / d c three" },
  { u: "orders at location one", expect: { type: "filter", warehouse: "DC-01" }, note: "location N → DC" },
  { u: "how is on time shipping trending", expect: { type: "query_kpi", kpi: "on_time" }, note: "on time → on-time" },
  { u: "open order R O four eight one two zero", expect: { type: "drill_order", orderId: "RO-48120" }, note: "spelled order number" },
  { u: "filter to blue bird", expect: { type: "filter", carrier: "Bluebird Express" }, note: "blue bird → bluebird" },
  { u: "over due orders", expect: { type: "filter", due: "past_due" }, note: "over due → past due" },
  { u: "hey sage what's slipping", expect: { type: "query_risk" }, note: "vocative variant" },
  { u: "back orders at memphis", expect: { type: "query_kpi", kpi: "backorders", warehouse: "DC-02" }, note: "back orders → backorder" },
  // unknown
  { u: "play some music", expect: { type: "unknown" } },
  { u: "", expect: { type: "unknown" } },
];

describe("Sage intent parser", () => {
  it("covers ≥ 30 utterance variants", () => expect(CASES.length).toBeGreaterThanOrEqual(30));
  for (const c of CASES) {
    it(`${c.note ? `[${c.note}] ` : ""}"${c.u}"`, () => {
      const r = parse(c.u);
      for (const [k, v] of Object.entries(c.expect)) expect((r.intent as any)[k]).toBe(v);
      if (r.intent.type !== "unknown") expect(r.confidence).toBeGreaterThanOrEqual(CONFIDENCE.UNSURE);
    });
  }
  it("a shaky carrier-only match is marked unsure (asks 'did you mean')", () => {
    const r = parse("filter to ridgelne"); // typo-grade mishear, nothing else to anchor
    expect(r.intent.type).toBe("filter");
    expect(r.confidence).toBeLessThan(CONFIDENCE.SURE);
  });
});
