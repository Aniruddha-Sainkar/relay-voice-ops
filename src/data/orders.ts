// ── Relay sample data: a fictional B2B distributor's order operations ────────
// ~420 orders across 4 distribution centers, 4 carriers, 5 product lines.
// Seeded RNG → identical dataset on every load. Nothing here is real.

export type WarehouseId = "DC-01" | "DC-02" | "DC-03" | "DC-04";
export const WAREHOUSES: { id: WarehouseId; city: string }[] = [
  { id: "DC-01", city: "Reno" },
  { id: "DC-02", city: "Memphis" },
  { id: "DC-03", city: "Newark" },
  { id: "DC-04", city: "Dallas" },
];
export const CARRIERS = ["Northwind Freight", "Bluebird Express", "Harbor Logistics", "Ridgeline Parcel"] as const;
export const PRODUCT_LINES = ["Industrial", "Medical Supply", "Electronics", "Consumer", "Automotive"] as const;
export const STATUSES = ["Open", "Picking", "Packed", "Shipped", "Delivered", "On hold"] as const;
export const PRIORITIES = ["Standard", "Priority", "Critical"] as const;

export type Carrier = (typeof CARRIERS)[number];
export type ProductLine = (typeof PRODUCT_LINES)[number];
export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Block = "none" | "docs" | "credit" | "stock";

export type Order = {
  id: string; // RO-48213
  customer: string;
  line: ProductLine;
  warehouse: WarehouseId;
  carrier: Carrier;
  status: Status;
  priority: Priority;
  block: Block;
  orderedAt: Date;
  shipBy: Date;
  shippedAt: Date | null;
  units: number;
  value: number;
  owner: string; // ops coordinator
};

const CUSTOMERS = [
  "Halden Industrial", "Fenwick & Co", "Marlowe Medical", "Orion Components", "Brightwater Retail",
  "Kestrel Automotive", "Sable Electronics", "Pinecrest Supply", "Vantage Labs", "Torrent Systems",
  "Alder Health", "Ironwood Manufacturing", "Lumen Devices", "Crescent Foods", "Beacon Motors",
];
const OWNERS = ["Priya", "Marcus", "Elena", "Tomas", "Aisha", "Ben"];

// mulberry32 — stable dataset
function rng(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = rng(20260904);
const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
const weighted = <T,>(a: { v: T; w: number }[]): T => {
  const total = a.reduce((s, x) => s + x.w, 0);
  let x = r() * total;
  for (const e of a) if ((x -= e.w) <= 0) return e.v;
  return a[a.length - 1].v;
};

const now = new Date();
export const TODAY = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const day = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const fmt = (d: Date | null) =>
  d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "—";

const rows: Order[] = [];
for (let i = 0; i < 420; i++) {
  const orderedAt = day(TODAY, -Math.floor(r() * 30));
  const lead = 2 + Math.floor(r() * 6);
  const shipBy = day(orderedAt, lead);
  const isPastShipBy = shipBy < TODAY;
  const status: Status = isPastShipBy
    ? weighted([{ v: "Shipped", w: 52 }, { v: "Delivered", w: 26 }, { v: "Packed", w: 8 }, { v: "Picking", w: 6 }, { v: "On hold", w: 5 }, { v: "Open", w: 3 }])
    : weighted([{ v: "Open", w: 30 }, { v: "Picking", w: 26 }, { v: "Packed", w: 18 }, { v: "Shipped", w: 16 }, { v: "On hold", w: 10 }]);
  const shippedAt =
    status === "Shipped" || status === "Delivered"
      ? day(shipBy, r() < 0.78 ? -Math.floor(r() * 2) : 1 + Math.floor(r() * 4))
      : null;
  const block: Block =
    status === "On hold"
      ? weighted([{ v: "docs", w: 5 }, { v: "credit", w: 3 }, { v: "stock", w: 3 }])
      : status === "Open" || status === "Picking"
        ? weighted([{ v: "none", w: 86 }, { v: "docs", w: 8 }, { v: "stock", w: 6 }])
        : "none";
  rows.push({
    id: `RO-${48000 + i}`,
    customer: pick(CUSTOMERS),
    line: pick(PRODUCT_LINES),
    warehouse: weighted([{ v: "DC-02", w: 34 }, { v: "DC-01", w: 28 }, { v: "DC-03", w: 22 }, { v: "DC-04", w: 16 }]),
    carrier: pick(CARRIERS),
    status,
    priority: weighted([{ v: "Standard", w: 62 }, { v: "Priority", w: 28 }, { v: "Critical", w: 10 }]),
    block,
    orderedAt,
    shipBy,
    shippedAt: shippedAt && shippedAt <= TODAY ? shippedAt : null,
    units: 4 + Math.floor(r() * 120),
    value: Math.round(400 + r() * 24000),
    owner: pick(OWNERS),
  });
}
export const ORDERS: readonly Order[] = rows;

// ── Filters ───────────────────────────────────────────────────────────────────
export type Filter = {
  warehouse: "all" | WarehouseId;
  carrier: "all" | Carrier;
  line: "all" | ProductLine;
  status: "all" | Status;
  priority: "all" | Priority;
};
export const EMPTY_FILTER: Filter = { warehouse: "all", carrier: "all", line: "all", status: "all", priority: "all" };

export function applyFilter(list: readonly Order[], f: Filter): Order[] {
  return list.filter(
    (o) =>
      (f.warehouse === "all" || o.warehouse === f.warehouse) &&
      (f.carrier === "all" || o.carrier === f.carrier) &&
      (f.line === "all" || o.line === f.line) &&
      (f.status === "all" || o.status === f.status) &&
      (f.priority === "all" || o.priority === f.priority),
  );
}

// ── Derived ───────────────────────────────────────────────────────────────────
export const isOpen = (o: Order) => o.status === "Open" || o.status === "Picking" || o.status === "Packed" || o.status === "On hold";
export const pastDue = (list: readonly Order[]) => list.filter((o) => isOpen(o) && startOfDay(o.shipBy) < TODAY);
export const dueToday = (list: readonly Order[]) => list.filter((o) => isOpen(o) && startOfDay(o.shipBy).getTime() === TODAY.getTime());
export const blockedOn = (list: readonly Order[], b: Block) => list.filter((o) => isOpen(o) && o.block === b);
export const shipped24h = (list: readonly Order[]) => list.filter((o) => o.shippedAt && startOfDay(o.shippedAt) >= day(TODAY, -1));

export type Kpis = {
  open: number; pastDue: number; blockedDocs: number; creditHolds: number; backorders: number;
  shipped24h: number; onTimePct: number; avgCycle: number; critical: number; exceptions: number;
};
export function computeKpis(list: readonly Order[]): Kpis {
  const open = list.filter(isOpen);
  const shipped = list.filter((o) => o.shippedAt);
  const onTime = shipped.filter((o) => startOfDay(o.shippedAt!) <= startOfDay(o.shipBy)).length;
  const cycle = shipped.reduce((s, o) => s + Math.max(0, (o.shippedAt!.getTime() - o.orderedAt.getTime()) / 86400000), 0);
  return {
    open: open.length,
    pastDue: pastDue(list).length,
    blockedDocs: blockedOn(list, "docs").length,
    creditHolds: blockedOn(list, "credit").length,
    backorders: blockedOn(list, "stock").length,
    shipped24h: shipped24h(list).length,
    onTimePct: shipped.length ? Math.round((onTime / shipped.length) * 100) : 0,
    avgCycle: shipped.length ? +(cycle / shipped.length).toFixed(1) : 0,
    critical: open.filter((o) => o.priority === "Critical").length,
    exceptions: open.filter((o) => o.block !== "none").length,
  };
}

export function byWarehouse(list: readonly Order[]): { warehouse: WarehouseId; count: number }[] {
  const m = new Map<WarehouseId, number>();
  for (const o of list) m.set(o.warehouse, (m.get(o.warehouse) ?? 0) + 1);
  return [...m].map(([warehouse, count]) => ({ warehouse, count })).sort((a, b) => b.count - a.count);
}
export function byStatus(list: readonly Order[]): { status: Status; count: number }[] {
  const m = new Map<Status, number>();
  for (const o of list) m.set(o.status, (m.get(o.status) ?? 0) + 1);
  return [...m].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count);
}
export const distinctOwners = (list: readonly Order[]) => [...new Set(list.map((o) => o.owner))].sort();

/** Compare a KPI across a dimension; best → worst. */
export function compareBy(
  list: readonly Order[],
  dimension: "warehouse" | "carrier" | "line",
  kpi: "cycle_time" | "on_time" | "past_due",
): { rows: { key: string; value: number; n: number }[]; unit: string; lowerIsBetter: boolean } {
  const groups = new Map<string, Order[]>();
  for (const o of list) {
    const k = dimension === "warehouse" ? o.warehouse : dimension === "carrier" ? o.carrier : o.line;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(o);
  }
  const lowerIsBetter = kpi !== "on_time";
  const unit = kpi === "cycle_time" ? "d" : kpi === "on_time" ? "%" : "";
  const out: { key: string; value: number; n: number }[] = [];
  for (const [key, g] of groups) {
    const k = computeKpis(g);
    const value = kpi === "cycle_time" ? k.avgCycle : kpi === "on_time" ? k.onTimePct : k.pastDue;
    if (g.length >= 8) out.push({ key, value, n: g.length });
  }
  out.sort((a, b) => (lowerIsBetter ? a.value - b.value : b.value - a.value));
  return { rows: out, unit, lowerIsBetter };
}

/** Daily series for the last 14 days: shipped count + on-time %. */
export function trend(list: readonly Order[], days = 14) {
  const series: { label: string; shipped: number; onTimePct: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = day(TODAY, -i);
    const s = list.filter((o) => o.shippedAt && startOfDay(o.shippedAt).getTime() === d.getTime());
    const on = s.filter((o) => startOfDay(o.shippedAt!) <= startOfDay(o.shipBy)).length;
    series.push({ label: fmt(d), shipped: s.length, onTimePct: s.length ? Math.round((on / s.length) * 100) : 0 });
  }
  return series;
}

export const warehouseLabel = (id: string) => {
  const w = WAREHOUSES.find((x) => x.id === id);
  return w ? `${w.id} ${w.city}` : id;
};
