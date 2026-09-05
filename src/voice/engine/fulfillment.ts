// ── Fulfillment: intent → (1) drive the board, (2) read-back, (3) spotlight ──
// Read-backs are computed from the same ORDERS + predicates the cards use, so
// the number Sage says is the number on screen.

import { applyFilter, blockedOn, byWarehouse, compareBy, computeKpis, ORDERS, pastDue, shipped24h, startOfDay, TODAY, warehouseLabel, type Filter, type Order } from "../../data/orders";
import type { FilterSlots, VoiceIntent } from "../intent/schema";
import { emailOwners, reportToCarrier, type ProposedAction } from "./actions";
import { splitPhrase, T } from "./readback";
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
function scope(f: Filter): string {
  const p: string[] = [];
  if (f.priority !== "all") p.push(f.priority.toLowerCase());
  if (f.line !== "all") p.push(f.line);
  if (f.status !== "all") p.push(`on ${f.status.toLowerCase()}`);
  if (f.warehouse !== "all") p.push(`at ${f.warehouse}`);
  if (f.carrier !== "all") p.push(`with ${f.carrier}`);
  return p.join(" ");
}
const sfx = (f: Filter) => { const s = scope(f); return s ? ` ${s}` : ""; };
/** Per-warehouse split — only worth saying when more than one warehouse is in scope. */
const whSplit = (rows: Order[], max = 3) => { const s = byWarehouse(rows); return s.length > 1 ? splitPhrase(s, max) : ""; };

function onTimeTrend(rows: readonly Order[]) {
  const win = (from: number, to: number) => {
    const s = rows.filter((o) => o.shippedAt && startOfDay(o.shippedAt) >= addDays(TODAY, from) && startOfDay(o.shippedAt) <= addDays(TODAY, to));
    const on = s.filter((o) => startOfDay(o.shippedAt!) <= startOfDay(o.shipBy)).length;
    return s.length ? Math.round((on / s.length) * 100) : 0;
  };
  const cur = win(-6, 0), prev = win(-13, -7), d = cur - prev;
  return { pct: cur, dir: d > 1 ? `up ${d} points on last week` : d < -1 ? `down ${Math.abs(d)} points on last week` : "flat on last week" };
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
        return { answer: T.pastDue(pd.length, scope(f), whSplit(pd), docs.length), spotlight: { targets: ["pastDue"] }, focus: ["Past due"], saved, action: docs.length ? emailOwners(scope(f), docs) : undefined };
      }
      if (intent.due === "shipped_24h") return { answer: T.kpi.shipped(sfx(f), shipped24h(rows).length), spotlight: { targets: ["shipped"] }, focus: ["Shipped 24h"], saved };
      return { answer: T.filtered(scope(f) || "everything", k.open, k.pastDue, k.exceptions), spotlight: { targets: ["open", "pastDue"] }, saved };
    }
    case "query_kpi": {
      const { f, applied } = target(cur, intent);
      if (applied) board.set(f);
      const rows = applyFilter(ORDERS, f);
      const k = computeKpis(rows);
      const s = sfx(f);
      const saved = estimateSaved({ facets: Math.max(1, applied), rowsScanned: rows.length, chart: intent.kpi === "on_time" || intent.kpi === "cycle_time" });
      switch (intent.kpi) {
        case "on_time": { const tr = onTimeTrend(rows); return { answer: T.kpi.onTime(s, tr.pct, tr.dir), spotlight: { targets: ["onTime", "trend"] }, focus: ["On-time"], saved }; }
        case "cycle_time": return { answer: T.kpi.cycle(s, k.avgCycle), spotlight: { targets: ["cycle"] }, saved };
        case "blocked": return { answer: T.kpi.blocked(s, k.blockedDocs, k.creditHolds, k.backorders), spotlight: { targets: ["blocked"] }, focus: ["Blocked"], saved };
        case "shipped": return { answer: T.kpi.shipped(s, k.shipped24h), spotlight: { targets: ["shipped"] }, saved };
        case "critical": return { answer: T.kpi.critical(s, k.critical), spotlight: { targets: ["critical"] }, focus: ["Critical"], saved };
        case "backorders": return { answer: T.kpi.backorders(s, k.backorders), spotlight: { targets: ["backorders"] }, saved };
        case "past_due": return { answer: T.kpi.pastDue(s, k.pastDue, whSplit(pastDue(rows))), spotlight: { targets: ["pastDue"] }, focus: ["Past due"], saved };
        default: return { answer: T.kpi.open(s, k.open, k.pastDue), spotlight: { targets: ["open"] }, saved };
      }
    }
    case "query_risk": {
      const rows = applyFilter(ORDERS, cur);
      const pd = pastDue(rows), docs = blockedOn(rows, "docs"), k = computeKpis(rows);
      const pdDocs = pd.filter((o) => o.block === "docs");
      const action = pdDocs.length ? emailOwners(scope(cur), pdDocs) : undefined;
      const proposal = action ? `Want me to draft the email for the ${pdDocs.length} stuck on documents?` : "";
      return { answer: T.risk(pd.length, whSplit(pd, 2), docs.length, k.critical, proposal), spotlight: { targets: ["pastDue", "blocked", "critical"], sequential: true }, focus: ["Needs attention"], action, saved: estimateSaved({ facets: 0, rowsScanned: rows.length }) };
    }
    case "compare": {
      // Comparing across a dimension means that dimension's own facet must not
      // be pinned (you can't compare warehouses while filtered to one warehouse).
      const rows = applyFilter(ORDERS, { ...cur, [intent.dimension]: "all" } as Filter);
      const c = compareBy(rows, intent.dimension, intent.kpi);
      const kpiWord = intent.kpi === "cycle_time" ? "cycle time" : intent.kpi === "on_time" ? "on-time shipping" : "past-due orders";
      const dimWord = intent.dimension === "line" ? "product line" : intent.dimension;
      if (c.rows.length < 2) return { answer: `Not enough data to compare ${kpiWord} by ${dimWord}.` };
      const fmtV = (v: number) => (c.unit === "%" ? `${v}%` : c.unit === "d" ? `${v} days` : `${v}`);
      const best = c.rows[0], worst = c.rows[c.rows.length - 1];
      const gap = intent.kpi === "on_time" ? `${Math.abs(best.value - worst.value)}-point spread` : intent.kpi === "cycle_time" ? `${+(worst.value - best.value).toFixed(1)}-day gap` : `${worst.value - best.value}-order gap`;
      const lbl = (kk: string) => (intent.dimension === "warehouse" ? warehouseLabel(kk) : kk);
      return { answer: T.compare(kpiWord, dimWord, `${lbl(best.key)} leads at ${fmtV(best.value)}`, `${lbl(worst.key)} trails at ${fmtV(worst.value)}`, gap), compare: { dimension: intent.dimension, kpi: intent.kpi, rows: c.rows, unit: c.unit, lowerIsBetter: c.lowerIsBetter }, focus: [`Compare · ${kpiWord}`], saved: estimateSaved({ facets: 0, rowsScanned: rows.length, chart: true }) };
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
    if (affected.length) return emailOwners(scope(cur), affected);
  }
  return null;
}

export function describe(intent: VoiceIntent): string {
  switch (intent.type) {
    case "filter": return `filter to ${[intent.due === "past_due" ? "past due" : intent.due, intent.priority, intent.line, intent.status, intent.warehouse, intent.carrier].filter(Boolean).join(", ") || "the current view"}`;
    case "query_kpi": return `the ${intent.kpi.replace("_", " ")} number${intent.warehouse ? ` at ${intent.warehouse}` : ""}`;
    case "compare": return `compare ${intent.kpi.replace("_", " ")} by ${intent.dimension}`;
    case "query_risk": return "what needs your attention";
    case "drill_order": return `order ${intent.orderId}`;
    case "reset": return "clear the filters";
    default: return "that";
  }
}
