// ── Deterministic intent parser (rules + fuzzy) ──────────────────────────────
// No LLM, no network. Maps an utterance to exactly one intent in the closed
// schema, with a confidence the controller uses to pick a confirmation tier.

import { CARRIERS, PRODUCT_LINES, WAREHOUSES, type Carrier, type Priority, type ProductLine, type Status, type WarehouseId } from "../../data/orders";
import { findInText } from "./fuzzy";
import { normalize } from "./normalize";
import { CONFIDENCE, type CompareDim, type CompareKpi, type DueSlot, type KpiKey, type ParseResult, type Refusal, type VoiceIntent } from "./schema";

const HELP = /\b(what can i (ask|say)|help me|show help|what commands|how do i use)\b|^help$/;
const RESET = /\b(clear (all )?(the )?filters?|reset|start over|clear everything|remove (all )?filters?)\b|^show (me )?(everything|all( the)? orders)$/;
const CANCEL = /^(no|nope|cancel|never ?mind|stop|discard|forget it|abort)\b/;
const EDIT = /\b(edit|change (it|that|this)|let me edit|modify|revise)\b/;
const CONFIRM = /^(yes|yeah|yep|sure|confirm|do it|go ahead|proceed|approve|looks good|send( it)?|draft|report|email|write to|log it|save it)\b/;
const RISK = /\b(what needs my attention|needs attention|what should i (look at|focus on|check)|what'?s slipping|what'?s at risk|brief me|where should i look|anything urgent)\b/;
const COMPARE = /\b(compare|versus|\bvs\b|difference between|which (warehouse|dc|carrier|(product )?line))\b/;
// The same question without the word "compare": "What carrier has the best on-time rate?"
const GROUP = /\b(warehouse|dc|carriers?|(product )?lines?)\b/;
const RANK = /\b(best|worst|better|(?:most|least)(?! (?:critical|urgent|important|recent))|fewest|fastest|slowest|quickest|longest|shortest|highest|lowest)\b/;
// Things a person may ask for that this board cannot do. Say so, instead of showing a list as if that were the answer.
const CANNOT = /^(?:please |can you |could you )?(?:(delete|erase|remove|cancel|refund|ship|release|reassign|assign|move|close|hold)\b(?=.*\b(?:orders?|shipments?|everything|ro-\d+)\b)|(change|update)\b(?= (?:the |all |this |every )?(?:orders?|status|priority|carrier|ship)))/;
const LEAVE_OUT = /\b(except|excluding|other than|apart from|not|isn't|aren't|without)\b/;
const Q = /\b(how|what|whats|what's|how's|hows|trend|trending|how many|number of|show me the)\b/;

const CITY: Record<string, WarehouseId> = { reno: "DC-01", memphis: "DC-02", newark: "DC-03", dallas: "DC-04" };
const LINE_ALIAS: Array<[RegExp, ProductLine]> = [
  [/\bmedical( supply)?\b/, "Medical Supply"], [/\bindustrial\b/, "Industrial"], [/\belectronics?\b/, "Electronics"],
  [/\bconsumer\b/, "Consumer"], [/\bautomotive|auto parts\b/, "Automotive"],
];
const STATUS_ALIAS: Array<[RegExp, Status]> = [
  [/\bon hold|held\b/, "On hold"], [/\bpicking\b/, "Picking"], [/\bpacked\b/, "Packed"],
  [/\bdelivered\b/, "Delivered"], [/\bshipped\b/, "Shipped"], // "open orders" is the card (nothing has left yet), not the status Open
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
  [/\bpast due\b/, "past_due"], [/\bopen\b|\bbacklog\b|^how many orders( do we have| are there| have we got)?( in total| today| now| right now)?$/, "open"],
];

/** Every warehouse in the sentence, in the order it was said. The board can only filter to one. */
function warehouses(t: string): WarehouseId[] {
  const said = [...t.matchAll(/\bdc-0([1-4])\b|\b(reno|memphis|newark|dallas)\b/g)].map((m) => (m[1] ? (`DC-0${m[1]}` as WarehouseId) : CITY[m[2]]));
  return [...new Set(said)];
}
/** "late in Boston": a place this board does not have. Anything that is not a place ("in total", "at risk") is on the list. */
const NOT_A_PLACE = /^(the|our|my|all|any|each|every|this|that|these|those|both|total|general|stock|transit|picking|packing|view|play|risk|once|least|most|last|time|order|orders|hold|progress|night|warehouse|electronics?|medical|industrial|consumer|automotive|auto|critical|priority|standard|northwind|bluebird|harbor|ridgeline)$/;
function strangePlace(t: string): string | undefined {
  for (const m of t.matchAll(/\b(?:in|at|from)\s+([a-z]{3,})\b/g)) if (!(m[1] in CITY) && !NOT_A_PLACE.test(m[1])) return m[1];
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
  const refuse = (refusal: Refusal) => { trace.push(`refused: ${refusal.why}`); return done({ type: "unknown", transcript: raw, refusal }, 0); };
  const verb = t.match(CANNOT);
  if (verb) return refuse({ why: "cannot", word: verb[1] ?? verb[2] }); // before CANCEL: "cancel order 48120" is not "cancel the draft"
  if (CANCEL.test(t)) return done({ type: "action_cancel" }, 0.9);
  if (EDIT.test(t) && !Q.test(t)) return done({ type: "action_edit" }, 0.85);
  if (CONFIRM.test(t)) { trace.push("action verb"); return done({ type: "action_confirm" }, 0.85); }
  if (RISK.test(t)) return done({ type: "query_risk" }, 0.92);

  const idm = t.match(/\bro-(\d{5})\b/) ?? t.match(/\border (\d{2,6})\b/);
  if (idm) { trace.push(`order=RO-${idm[1]}`); return done({ type: "drill_order", orderId: `RO-${idm[1]}` }, 0.85); }

  const whs = warehouses(t); const wh = whs[0]; const car = carrier(t); const line = first(t, LINE_ALIAS);
  if (COMPARE.test(t) || (GROUP.test(t) && RANK.test(t) && !wh && !car.v && !line)) {
    const dimension: CompareDim = /\bcarriers?\b/.test(t) ? "carrier" : /\b(product )?lines?\b/.test(t) ? "line" : "warehouse";
    const said: CompareKpi | undefined = /\b(on-time|punctual|reliable)\b/.test(t) ? "on_time" : /\b(past due|late)\b/.test(t) ? "past_due" : /\b(cycle|slow\w*|fast\w*|quick\w*|long\w*|short\w*|days?)\b/.test(t) ? "cycle_time" : undefined;
    trace.push(`compare ${said ?? "(not said)"} by ${dimension}`);
    // "Which carrier is worst?" does not say worst at what. Ask, do not pick for them.
    return done({ type: "compare", dimension, kpi: said ?? "on_time" }, said ? 0.88 : 0.7);
  }

  const status = first(t, STATUS_ALIAS); const priority = first(t, PRIORITY_ALIAS); const due = first(t, DUE_ALIAS); const kpi = first(t, KPI_ALIAS);
  if (wh) trace.push(`warehouse=${wh}`); if (car.v) trace.push(`carrier=${car.v} (${car.s?.toFixed(2)})`); if (line) trace.push(`line=${line}`);
  if (status) trace.push(`status=${status}`); if (priority) trace.push(`priority=${priority}`); if (due) trace.push(`due=${due}`); if (kpi) trace.push(`kpi=${kpi}`);

  const slots = { warehouse: wh, carrier: car.v, line, status, priority, due };
  const hasFilter = !!(wh || car.v || line || status || priority || due);
  if (hasFilter || kpi) {
    if (LEAVE_OUT.test(t)) return refuse({ why: "leave_out" });
    if (whs.length > 1) return refuse({ why: "one_warehouse" });
    const strange = strangePlace(t);
    if (strange && !wh) return refuse({ why: "no_such_place", word: strange[0].toUpperCase() + strange.slice(1) });
  }
  const countQ = /\bhow many\b/.test(t);

  // A metric question wins when phrased as a question / trend, or "how many X".
  // Metrics with no filter facet behind them (backorders, cycle time, on-time)
  // are a query even without a question word: "back orders at memphis".
  const kpiOnly = kpi === "backorders" || kpi === "cycle_time" || kpi === "on_time";
  const wantsKpi = (kpi && (Q.test(t) || /\btrend/.test(t))) || (countQ && (due === "past_due" || kpi)) || kpiOnly;
  if (wantsKpi) {
    const k: KpiKey | undefined = kpi ?? (due === "past_due" ? "past_due" : undefined);
    if (k) {
      // The word that names the number is not a filter as well. "How many are on hold" asks for the On hold card,
      // and filtering to the status On hold first would change that card and give a smaller number.
      const own = /\bshow\b/.test(t) ? {} : k === "blocked" || k === "shipped" || k === "open" ? { status: undefined } : k === "critical" ? { priority: undefined } : {};
      // "Blocked on documents" names one reason, so that number comes first and the whole On hold card second.
      const reason = k !== "blocked" ? {} : /\b(documents?|docs|paperwork)\b/.test(t) ? { reason: "docs" as const } : /\bcredit\b/.test(t) ? { reason: "credit" as const } : {};
      return done({ type: "query_kpi", kpi: k, ...slots, ...own, ...reason }, 0.86);
    }
  }
  if (hasFilter) {
    // A carrier matched only fuzzily, with nothing else to anchor it → be unsure.
    const shaky = car.v && car.s !== undefined && car.s < 0.86 && !wh && !line && !status && !due && !priority;
    return done({ type: "filter", ...slots }, shaky ? Math.max(CONFIDENCE.UNSURE - 0.01, car.s! * 0.7) : 0.86);
  }
  if (kpi) return done({ type: "query_kpi", kpi }, kpi === "open" ? 0.86 : 0.72);
  return done({ type: "unknown", transcript: raw }, 0);
}
