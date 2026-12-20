// ── Fulfillment: intent → (1) drive the board, (2) read-back, (3) spotlight ──
// Read-backs are computed from the same ORDERS + predicates the cards use, so
// the number Sage says is the number on screen.

import { applyFilter, blockedOn, byWarehouse, compareBy, computeKpis, dueToday, ORDERS, pastDue, shipped24h, startOfDay, TODAY, warehouseLabel, type Filter, type Order } from "../../data/orders";
import type { FilterSlots, VoiceIntent } from "../intent/schema";
import { emailOwners, reportToCarrier, type ProposedAction } from "./actions";
import { splitPhrase, T, type Words } from "./readback";
import { estimateSaved } from "./savings";

export type SpotlightPlan = { targets: string[]; sequential?: boolean };
export type CompareData = { dimension: string; kpi: string; rows: { key: string; value: number; n: number }[]; unit: string; lowerIsBetter: boolean };
export type Fulfilled = { answer: string; spotlight?: SpotlightPlan; action?: ProposedAction; focus?: string[]; saved?: number; compare?: CompareData };
export type BoardHandle = { set: (p: Partial<Filter>) => void; reset: () => void };

function target(cur: Filter, s: FilterSlots): { f: Filter; applied: number } {
  const f: Filter = { ...cur };
  let applied = 0;
  (["warehouse", "carrier", "line", "status", "priority"] as const).forEach((k) => {
    const v = s[k];
    if (v && v !== cur[k]) { (f as any)[k] = v; applied++; }
  });
  return { f, applied };
}
function words(f: Filter): Words {
  const on = <T extends string>(v: T | "all") => (v === "all" ? "" : v);
  return {
    adj: [on(f.priority), f.status === "Packed" || f.status === "Shipped" || f.status === "Delivered" ? f.status : "", on(f.line)].filter(Boolean).join(" ").toLowerCase(),
    tail: [f.status === "On hold" ? "on hold" : f.status === "Picking" ? "in picking" : f.status === "Open" ? "in status Open" : "", on(f.warehouse) && `at ${f.warehouse}`, on(f.carrier) && `with ${f.carrier}`].filter(Boolean).join(" "),
  };
}
/** Per-warehouse split, only worth saying when more than one warehouse is in scope. */
const whSplit = (rows: Order[]) => { const s = byWarehouse(rows); return s.length > 1 ? splitPhrase(s) : ""; };

function onTimeTrend(rows: readonly Order[]) {
  const win = (from: number, to: number) => {
    const s = rows.filter((o) => o.shippedAt && startOfDay(o.shippedAt) >= addDays(TODAY, from) && startOfDay(o.shippedAt) <= addDays(TODAY, to));
    const on = s.filter((o) => startOfDay(o.shippedAt!) <= startOfDay(o.shipBy)).length;
    return s.length ? Math.round((on / s.length) * 100) : 0;
  };
  const cur = win(-6, 0), prev = win(-13, -7), d = cur - prev;
  return { pct: cur, dir: d > 1 ? `up ${d} points on the week before` : d < -1 ? `down ${Math.abs(d)} points on the week before` : "flat on the week before" };
}
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

export function fulfill(intent: VoiceIntent, cur: Filter, board: BoardHandle): Fulfilled {
  switch (intent.type) {
    case "filter": {
      const { f, applied } = target(cur, intent);
      if (applied) board.set(f);
      const rows = applyFilter(ORDERS, f);
      const k = computeKpis(rows);
      const saved = estimateSaved({ facets: Math.max(1, applied), rowsScanned: rows.length });
      if (intent.due === "past_due") {
        const pd = pastDue(rows);
        const docs = pd.filter((o) => o.block === "docs");
        return { answer: T.pastDue(pd.length, words(f), whSplit(pd), docs.length), spotlight: { targets: ["pastDue"] }, focus: ["Past due"], saved, action: docs.length ? emailOwners(words(f), docs) : undefined };
      }
      if (intent.due === "shipped_24h") return { answer: T.kpi.shipped(words(f), shipped24h(rows).length), spotlight: { targets: ["shipped"] }, focus: ["Shipped 24h"], saved };
      if (intent.due === "due_today") return { answer: T.dueToday(dueToday(rows).length, words(f)), spotlight: { targets: ["table"] }, focus: ["Due today"], saved };
      return { answer: T.filtered(words(f), k.open, k.pastDue, k.exceptions), spotlight: { targets: ["open", "pastDue"] }, saved };
    }
    case "query_kpi": {
      const { f, applied } = target(cur, intent);
      if (applied) board.set(f);
      const rows = applyFilter(ORDERS, f);
      const k = computeKpis(rows);
      const w = words(f);
      const saved = estimateSaved({ facets: Math.max(1, applied), rowsScanned: rows.length, chart: intent.kpi === "on_time" || intent.kpi === "cycle_time" });
      switch (intent.kpi) {
        case "on_time": { const tr = onTimeTrend(rows); return { answer: T.kpi.onTime(w, k.onTimePct, tr.pct, tr.dir), spotlight: { targets: ["onTime", "trend"] }, focus: ["On-time"], saved }; }
        case "cycle_time": return { answer: T.kpi.cycle(w, k.avgCycle), spotlight: { targets: ["cycle"] }, saved };
        case "blocked": return { answer: intent.reason ? T.kpi.held(w, intent.reason === "docs" ? k.blockedDocs : k.creditHolds, intent.reason === "docs" ? "blocked on documents" : "on credit hold", k.exceptions) : T.kpi.blocked(w, k.blockedDocs, k.creditHolds, k.backorders), spotlight: { targets: ["blocked"] }, focus: ["Blocked"], saved };
        case "shipped": return { answer: T.kpi.shipped(w, k.shipped24h), spotlight: { targets: ["shipped"] }, saved };
        case "critical": return { answer: T.kpi.critical(w, k.critical), spotlight: { targets: ["critical"] }, focus: ["Critical"], saved };
        case "backorders": return { answer: T.kpi.backorders(w, k.backorders), spotlight: { targets: ["backorders"] }, saved };
        case "past_due": return { answer: T.kpi.pastDue(w, k.pastDue, whSplit(pastDue(rows))), spotlight: { targets: ["pastDue"] }, focus: ["Past due"], saved };
        default: return { answer: T.kpi.open(w, k.open, k.pastDue), spotlight: { targets: ["open"] }, saved };
      }
    }
    case "query_risk": {
      const rows = applyFilter(ORDERS, cur);
      const pd = pastDue(rows), docs = blockedOn(rows, "docs"), k = computeKpis(rows);
      const pdDocs = pd.filter((o) => o.block === "docs");
      const action = pdDocs.length ? emailOwners(words(cur), pdDocs) : undefined;
      const proposal = action ? `Want me to draft an email about the ${pdDocs.length === 1 ? "one that is" : `${pdDocs.length} that are`} late and missing documents?` : "";
      return { answer: T.risk(pd.length, whSplit(pd), docs.length, k.critical, proposal), spotlight: { targets: ["pastDue", "blocked", "critical"], sequential: true }, focus: ["Needs attention"], action, saved: estimateSaved({ facets: 0, rowsScanned: rows.length }) };
    }
    case "compare": {
      // Comparing across a dimension means that dimension's own facet must not
      // be pinned (you can't compare warehouses while filtered to one warehouse).
      const rows = applyFilter(ORDERS, { ...cur, [intent.dimension]: "all" } as Filter);
      const c = compareBy(rows, intent.dimension, intent.kpi);
      const kpiWord = intent.kpi === "cycle_time" ? "cycle time" : intent.kpi === "on_time" ? "on-time shipping" : "past-due orders";
      const dimWord = intent.dimension === "line" ? "product line" : intent.dimension;
      if (c.rows.length < 2) return { answer: `Not enough data to compare ${kpiWord} by ${dimWord}.` };
      const label = (key: string) => (intent.dimension === "warehouse" ? warehouseLabel(key) : key);
      const tied = (v: number) => ({ v, names: c.rows.filter((r) => r.value === v).map((r) => label(r.key)) }); // two warehouses can share first place
      return { answer: T.compare(intent.kpi, tied(c.rows[0].value), tied(c.rows[c.rows.length - 1].value)), compare: { dimension: intent.dimension, kpi: intent.kpi, rows: c.rows, unit: c.unit, lowerIsBetter: c.lowerIsBetter }, focus: [`Compare · ${kpiWord}`], saved: estimateSaved({ facets: 0, rowsScanned: rows.length, chart: true }) };
    }
    case "drill_order": {
      const o = ORDERS.find((x) => x.id === intent.orderId);
      if (!o) return { answer: `I can't find ${intent.orderId}. Order numbers look like RO-48120.` };
      return { answer: T.order(o.id, o.customer, o.status, o.warehouse, o.shipBy.toLocaleDateString("en-US", { month: "short", day: "numeric" }), o.block), spotlight: { targets: ["table"] }, saved: estimateSaved({ facets: 0, rowsScanned: 60 }) };
    }
    case "reset": board.reset(); return { answer: T.reset(), focus: [] };
    case "help": return { answer: T.help() };
    default: return { answer: "" };
  }
}

/** "Report this to Bluebird" / "draft the email" with nothing pending → derive. */
export function deriveAction(normalized: string, cur: Filter): ProposedAction | null {
  const rows = applyFilter(ORDERS, cur);
  const carrierHit = /\b(northwind|bluebird|harbor|ridgeline)\b/.exec(normalized);
  if (/\breport\b/.test(normalized) || carrierHit) {
    const name = carrierHit ? ({ northwind: "Northwind Freight", bluebird: "Bluebird Express", harbor: "Harbor Logistics", ridgeline: "Ridgeline Parcel" } as any)[carrierHit[1]] : cur.carrier !== "all" ? cur.carrier : "the carrier";
    const scoped = name === "the carrier" ? rows : rows.filter((o) => o.carrier === name);
    const pd = pastDue(scoped);
    return reportToCarrier(name, { pastDue: pd.length, blocked: computeKpis(scoped).exceptions }, pd.slice(0, 8));
  }
  if (/\b(draft|email|owners?)\b/.test(normalized)) {
    const pd = pastDue(rows);
    const docs = pd.filter((o) => o.block === "docs");
    const affected = docs.length ? docs : pd;
    if (affected.length) return emailOwners(words(cur), affected);
  }
  return null;
}

export function describe(intent: VoiceIntent): string {
  switch (intent.type) {
    case "filter": return `filter to ${[intent.due === "past_due" ? "past due" : intent.due, intent.priority, intent.line, intent.status, intent.warehouse, intent.carrier].filter(Boolean).join(", ") || "the current view"}`;
    case "query_kpi": return `the ${intent.reason === "docs" ? "blocked on documents" : intent.reason === "credit" ? "credit hold" : intent.kpi.replace("_", " ")} number${intent.warehouse ? ` at ${intent.warehouse}` : ""}`;
    case "compare": return `compare ${intent.kpi === "on_time" ? "on-time shipping" : intent.kpi === "past_due" ? "late orders" : "cycle time"} by ${intent.dimension === "line" ? "product line" : intent.dimension}`;
    case "query_risk": return "what needs your attention";
    case "drill_order": return `order ${intent.orderId}`;
    case "reset": return "clear the filters";
    default: return "that";
  }
}
