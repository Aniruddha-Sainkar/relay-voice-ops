// ── Deterministic intent parser (rules + fuzzy) ──────────────────────────────
// No LLM, no network. Maps an utterance to exactly one intent in the closed
// schema, with a confidence the controller uses to pick a confirmation tier.

import { CARRIERS, PRODUCT_LINES, WAREHOUSES, type Carrier, type Priority, type ProductLine, type Status, type WarehouseId } from "../../data/orders";
import { findInText } from "./fuzzy";
import { normalize } from "./normalize";
import { CONFIDENCE, type CompareDim, type CompareKpi, type DueSlot, type KpiKey, type ParseResult, type VoiceIntent } from "./schema";

const HELP = /\b(what can i (ask|say)|help me|show help|what commands|how do i use)\b/;
const RESET = /\b(clear (all )?(the )?filters?|reset|start over|clear everything|remove (all )?filters?)\b/;
const CANCEL = /^(no|nope|cancel|never ?mind|stop|discard|forget it|abort)\b/;
const EDIT = /\b(edit|change (it|that|this)|let me edit|modify|revise)\b/;
const CONFIRM = /^(yes|yeah|yep|sure|confirm|do it|go ahead|proceed|approve|looks good|send( it)?|draft|report|log it|save it)\b/;
const RISK = /\b(what needs my attention|needs attention|what should i (look at|focus on|check)|what'?s slipping|what'?s at risk|brief me|where should i look|anything urgent)\b/;
const COMPARE = /\b(compare|versus|\bvs\b|difference between|which (warehouse|dc|carrier|(product )?line))\b/;
const Q = /\b(how|what|whats|what's|how's|hows|trend|trending|how many|number of|show me the)\b/;

const CITY: Record<string, WarehouseId> = { reno: "DC-01", memphis: "DC-02", newark: "DC-03", dallas: "DC-04" };
const LINE_ALIAS: Array<[RegExp, ProductLine]> = [
  [/\bmedical( supply)?\b/, "Medical Supply"], [/\bindustrial\b/, "Industrial"], [/\belectronics?\b/, "Electronics"],
  [/\bconsumer\b/, "Consumer"], [/\bautomotive|auto parts\b/, "Automotive"],
];
const STATUS_ALIAS: Array<[RegExp, Status]> = [
  [/\bon hold|held\b/, "On hold"], [/\bpicking\b/, "Picking"], [/\bpacked\b/, "Packed"],
  [/\bdelivered\b/, "Delivered"], [/\bshipped\b/, "Shipped"], [/\bopen orders?\b/, "Open"],
];
const PRIORITY_ALIAS: Array<[RegExp, Priority]> = [[/\bcritical\b/, "Critical"], [/\bpriority\b/, "Priority"], [/\bstandard\b/, "Standard"]];
const DUE_ALIAS: Array<[RegExp, DueSlot]> = [
  [/\bshipped (in )?(the )?last (24|twenty four) hours?\b|\bshipped today\b/, "shipped_24h"],
  [/\bdue today\b|\bship(ping)? today\b/, "due_today"],
  [/\bpast due\b|\blate\b|\bslipping\b|\bmissed\b/, "past_due"],
];
const KPI_ALIAS: Array<[RegExp, KpiKey]> = [
  [/\bon-time\b/, "on_time"], [/\bcycle time\b/, "cycle_time"], [/\bbackorder/, "backorders"],
  [/\bblocked|on hold|holds?\b/, "blocked"], [/\bcritical\b/, "critical"], [/\bshipped\b/, "shipped"],
  [/\bpast due\b/, "past_due"], [/\bopen orders?\b|\bbacklog\b/, "open"],
];

function warehouse(t: string): WarehouseId | undefined {
  const m = t.match(/\bdc-0([1-4])\b/);
  if (m) return `DC-0${m[1]}` as WarehouseId;
  for (const [city, id] of Object.entries(CITY)) if (t.includes(city)) return id;
  return undefined;
}
function carrier(t: string): { v?: Carrier; s?: number } {
  const m = findInText(t, CARRIERS, (c) => c, 0.78);
  return m ? { v: m.item, s: m.score } : {};
}
const first = <T,>(t: string, table: Array<[RegExp, T]>): T | undefined => { for (const [re, v] of table) if (re.test(t)) return v; return undefined; };

export function parse(raw: string): ParseResult {
  const t = normalize(raw);
  const trace: string[] = [`normalized="${t}"`];
  const done = (intent: VoiceIntent, confidence: number): ParseResult => ({ intent, confidence, trace, normalized: t });
  if (!t) return done({ type: "unknown", transcript: raw }, 0);

  if (HELP.test(t)) return done({ type: "help" }, 0.95);
  if (RESET.test(t)) return done({ type: "reset" }, 0.95);
  if (CANCEL.test(t)) return done({ type: "action_cancel" }, 0.9);
  if (EDIT.test(t) && !Q.test(t)) return done({ type: "action_edit" }, 0.85);
  if (CONFIRM.test(t)) { trace.push("action verb"); return done({ type: "action_confirm" }, 0.85); }
  if (RISK.test(t)) return done({ type: "query_risk" }, 0.92);

  if (COMPARE.test(t)) {
    const dimension: CompareDim = /\bcarriers?\b/.test(t) ? "carrier" : /\b(product )?lines?\b/.test(t) ? "line" : "warehouse";
    const kpi: CompareKpi = /\bon-time\b/.test(t) ? "on_time" : /\bpast due|late\b/.test(t) ? "past_due" : "cycle_time";
    trace.push(`compare ${kpi} by ${dimension}`);
    return done({ type: "compare", dimension, kpi }, 0.88);
  }

  const idm = t.match(/\bro-(\d{5})\b/);
  if (idm) { trace.push(`order=RO-${idm[1]}`); return done({ type: "drill_order", orderId: `RO-${idm[1]}` }, 0.85); }

  const wh = warehouse(t); const car = carrier(t); const line = first(t, LINE_ALIAS);
  const status = first(t, STATUS_ALIAS); const priority = first(t, PRIORITY_ALIAS); const due = first(t, DUE_ALIAS); const kpi = first(t, KPI_ALIAS);
  if (wh) trace.push(`warehouse=${wh}`); if (car.v) trace.push(`carrier=${car.v} (${car.s?.toFixed(2)})`); if (line) trace.push(`line=${line}`);
  if (status) trace.push(`status=${status}`); if (priority) trace.push(`priority=${priority}`); if (due) trace.push(`due=${due}`); if (kpi) trace.push(`kpi=${kpi}`);

  const slots = { warehouse: wh, carrier: car.v, line, status, priority, due };
  const hasFilter = !!(wh || car.v || line || status || priority || due);
  const countQ = /\bhow many\b/.test(t);

  // A metric question wins when phrased as a question / trend, or "how many X".
  // Metrics with no filter facet behind them (backorders, cycle time, on-time)
  // are a query even without a question word: "back orders at memphis".
  const kpiOnly = kpi === "backorders" || kpi === "cycle_time" || kpi === "on_time";
  const wantsKpi = (kpi && (Q.test(t) || /\btrend/.test(t))) || (countQ && (due === "past_due" || kpi)) || kpiOnly;
  if (wantsKpi) {
    const k: KpiKey | undefined = kpi ?? (due === "past_due" ? "past_due" : undefined);
    if (k) return done({ type: "query_kpi", kpi: k, ...slots }, 0.86);
  }
  if (hasFilter) {
    // A carrier matched only fuzzily, with nothing else to anchor it → be unsure.
    const shaky = car.v && car.s !== undefined && car.s < 0.86 && !wh && !line && !status && !due && !priority;
    return done({ type: "filter", ...slots }, shaky ? Math.max(CONFIDENCE.UNSURE - 0.01, car.s! * 0.7) : 0.86);
  }
  if (kpi) return done({ type: "query_kpi", kpi }, 0.72);
  return done({ type: "unknown", transcript: raw }, 0);
}
