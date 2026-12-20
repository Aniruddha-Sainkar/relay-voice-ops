// ── The board: header, filters, list views, facts row, orders table ──────────
// Every element Sage can point at carries data-voice-kpi (see Spotlight.tsx).
import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Boxes, ChevronDown, ChevronUp, ChevronsUp, CircleCheckBig, CirclePause, ClipboardList, CreditCard, Download, FileText, Inbox, PackageCheck, TriangleAlert, Truck, X, type LucideIcon } from "lucide-react";
import { CARRIERS, dueToday, fmt, isOpen, PRIORITIES, PRODUCT_LINES, startOfDay, STATUSES, TODAY, trend, WAREHOUSES, warehouseLabel, type Block, type Filter, type Order, type Priority, type Status } from "../data/orders";
import { FOCUS_VIEW, useBoard, VIEW_LABEL, type View } from "../store";
import { useVoice } from "../voice/engine/controller";
import { AnimatedNumber } from "./AnimatedNumber";
import { Face } from "./Face";

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
const daysLate = (o: Order) => (isOpen(o) && startOfDay(o.shipBy) < TODAY ? Math.round((TODAY.getTime() - startOfDay(o.shipBy).getTime()) / 86400000) : 0);

// ── Status and priority marks: an icon that shows the thing, and the word ────
export const STATUS_ICON: Record<Status, LucideIcon> = { Open: Inbox, Picking: ClipboardList, Packed: PackageCheck, Shipped: Truck, Delivered: CircleCheckBig, "On hold": CirclePause };
export const BLOCK: Record<Exclude<Block, "none">, { icon: LucideIcon; word: string }> = {
  docs: { icon: FileText, word: "documents" }, credit: { icon: CreditCard, word: "credit" }, stock: { icon: Boxes, word: "stock" },
};
export function StatusTag({ status, block }: { status: Status; block: Block }) {
  if (block !== "none") { const B = BLOCK[block]; return <span className="tag tag-hold"><B.icon size={15} />{status}, {B.word}</span>; }
  const I = STATUS_ICON[status];
  return <span className="tag"><I size={15} />{status}</span>;
}
export function PriorityMark({ priority }: { priority: Priority }) {
  return <span className={`pri pri-${priority}`}>{priority === "Critical" ? <ChevronsUp size={15} strokeWidth={2.2} /> : priority === "Priority" ? <ChevronUp size={15} strokeWidth={2.2} /> : null}{priority}</span>;
}

// ── Header: what you are looking at, in one sentence ────────────────────────
export function BoardHeader() {
  const { filter, rows, kpis: k, shown } = useBoard();
  const narrowed = (["carrier", "line", "status", "priority"] as const).some((x) => filter[x] !== "all");
  const where = filter.warehouse === "all" ? `All ${WAREHOUSES.length} warehouses have` : `${warehouseLabel(filter.warehouse)} has`;
  const exportCsv = () => {
    const head = ["Order", "Customer", "Carrier", "Product line", "Warehouse", "Priority", "Status", "Blocked on", "Ship by", "Shipped", "Owner", "Units", "Value"];
    const body = shown.map((o) => [o.id, o.customer, o.carrier, o.line, warehouseLabel(o.warehouse), o.priority, o.status, o.block === "none" ? "" : BLOCK[o.block].word, fmt(o.shipBy), o.shippedAt ? fmt(o.shippedAt) : "", o.owner, o.units, o.value]);
    const csv = [head, ...body].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "relay-orders.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="head">
      <div>
        <h1>Orders</h1>
        <p>{where} {rows.length} {plural(rows.length, "order", "orders")}{narrowed ? " that match the filters" : ""}. {k.open} {plural(k.open, "has", "have")} not shipped yet.</p>
      </div>
      <button className="btn" onClick={exportCsv} disabled={!shown.length}><Download size={17} />Export this list</button>
    </div>
  );
}

// ── Filters: the same five facets voice can set, always visible ─────────────
const FACETS: { key: keyof Filter; label: string; all: string; options: readonly string[]; show?: (o: string) => string }[] = [
  { key: "warehouse", label: "Warehouse", all: "All warehouses", options: WAREHOUSES.map((w) => w.id), show: warehouseLabel },
  { key: "carrier", label: "Carrier", all: "All carriers", options: CARRIERS },
  { key: "line", label: "Product line", all: "All lines", options: PRODUCT_LINES },
  { key: "status", label: "Status", all: "Any status", options: STATUSES },
  { key: "priority", label: "Priority", all: "Any priority", options: PRIORITIES },
];
export function FilterBar() {
  const { filter, set } = useBoard();
  return (
    <div className="filters" data-voice-kpi="filters">
      {FACETS.map((f) => (
        <label key={f.key} className={`sel ${filter[f.key] !== "all" ? "on" : ""}`}>
          <span>{f.label}</span>
          <select value={filter[f.key]} onChange={(e) => set({ [f.key]: e.target.value } as Partial<Filter>)}>
            <option value="all">{f.all}</option>
            {f.options.map((o) => <option key={o} value={o}>{f.show ? f.show(o) : o}</option>)}
          </select>
          <ChevronDown size={16} />
        </label>
      ))}
    </div>
  );
}

// ── Views: which orders the list shows. Each count is that view's row count. ─
export function ViewTabs() {
  const { rows, kpis: k, view, setView, filter, reset } = useBoard();
  const { focus, clearFocus } = useVoice();
  const active = view !== "all" || FACETS.some((f) => filter[f.key] !== "all");
  // When a spoken answer is about one group of orders, the list opens that group.
  useEffect(() => { setView(focus.map((f) => FOCUS_VIEW[f]).find(Boolean) ?? "all"); }, [focus, setView]);
  const due = useMemo(() => dueToday(rows).length, [rows]);
  const tabs: { id: View; n: number; kpi?: string }[] = [
    { id: "all", n: rows.length }, { id: "open", n: k.open }, { id: "pastDue", n: k.pastDue }, { id: "dueToday", n: due },
    { id: "hold", n: k.exceptions }, { id: "critical", n: k.critical, kpi: "critical" }, { id: "stock", n: k.backorders, kpi: "backorders" },
  ];
  return (
    <div className="views-row">
      <div className="views" role="group" aria-label="Which orders to list">
        {tabs.map((t) => (
          <button key={t.id} className={view === t.id ? "on" : ""} aria-pressed={view === t.id} data-voice-kpi={t.kpi} onClick={() => setView(t.id)}>
            {VIEW_LABEL[t.id]}
            {t.id === "pastDue" && t.n > 0 ? <span className="late"><TriangleAlert size={15} strokeWidth={2} />{t.n}</span> : <b>{t.n}</b>}
          </button>
        ))}
      </div>
      {active && <button className="link" onClick={() => { reset(); clearFocus(); }}><X size={15} />Clear filters</button>}
    </div>
  );
}

// ── Facts: one divided row. Numbers count up on any change, voice or mouse. ──
function Fact({ id, label, value, decimals, unit, hint, late }: { id: string; label: string; value: number; decimals?: number; unit?: string; hint: string; late?: boolean }) {
  const hot = !!late && value > 0;
  return (
    <div className={`fact ${hot ? "is-late" : ""}`} data-voice-kpi={id}>
      <div className="lbl">{label}</div>
      <div className="fact-n">{hot && <TriangleAlert size={22} strokeWidth={2} />}<AnimatedNumber value={value} decimals={decimals} />{unit && <small>{unit}</small>}</div>
      <small className="hint">{hint}</small>
    </div>
  );
}
function Spark({ rows }: { rows: Order[] }) {
  const data = useMemo(() => trend(rows, 14), [rows]);
  const max = Math.max(4, ...data.map((d) => d.shipped));
  const W = 140, H = 36, bw = W / data.length;
  const line = data.map((d, i) => `${(i + 0.5) * bw},${3 + (1 - d.onTimePct / 100) * (H - 6)}`).join(" ");
  return (
    <div className="spark" data-voice-kpi="trend">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Last 14 days: orders shipped per day as bars, share shipped on time as a line">
        {data.map((d, i) => { const h = Math.max(1.5, (d.shipped / max) * H); return <rect key={i} x={i * bw + 1} y={H - h} width={bw - 2} height={h} rx="1" fill="var(--act-200)"><title>{`${d.label}: ${d.shipped} shipped, ${d.onTimePct}% on time`}</title></rect>; })}
        <polyline points={line} fill="none" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
export function Facts() {
  const { kpis: k, rows } = useBoard();
  return (
    <div className="facts">
      <Fact id="open" label="Open orders" value={k.open} hint="Not shipped yet" />
      <Fact id="pastDue" label="Past ship-by" value={k.pastDue} late hint="Late, not shipped" />
      <Fact id="blocked" label="On hold" value={k.exceptions} hint={`${k.blockedDocs} documents, ${k.creditHolds} credit, ${k.backorders} stock`} />
      <Fact id="shipped" label="Shipped in 24 hours" value={k.shipped24h} hint="Left the dock" />
      <div className="fact" data-voice-kpi="onTime">
        <div className="lbl">Shipped on time</div>
        <div className="wide-row">
          <div className="fact-n"><AnimatedNumber value={k.onTimePct} suffix="%" /></div>
          <Spark rows={rows} />
        </div>
        <small className="hint">14 days: bars shipped, line on time</small>
      </div>
      <Fact id="cycle" label="Order to ship" value={k.avgCycle} decimals={1} unit="days" hint="On average" />
    </div>
  );
}

// ── Orders table: sortable, two-line cells, late shown as a red line of words ─
type SortKey = "id" | "customer" | "priority" | "status" | "shipBy" | "owner" | "value";
const RANK: Record<Priority, number> = { Standard: 0, Priority: 1, Critical: 2 };
const STAGE: Record<Status, number> = { Open: 0, Picking: 1, Packed: 2, "On hold": 3, Shipped: 4, Delivered: 5 };
const CMP: Record<SortKey, (a: Order, b: Order) => number> = {
  id: (a, b) => a.id.localeCompare(b.id),
  customer: (a, b) => a.customer.localeCompare(b.customer) || a.carrier.localeCompare(b.carrier),
  priority: (a, b) => RANK[a.priority] - RANK[b.priority],
  status: (a, b) => STAGE[a.status] - STAGE[b.status] || a.block.localeCompare(b.block),
  shipBy: (a, b) => a.shipBy.getTime() - b.shipBy.getTime(),
  owner: (a, b) => a.owner.localeCompare(b.owner),
  value: (a, b) => a.value - b.value,
};
/** Default order: most days late first, then what ships next, then what already left (newest first). */
const byUrgency = (a: Order, b: Order) =>
  daysLate(b) - daysLate(a) || Number(isOpen(b)) - Number(isOpen(a)) || (isOpen(a) ? a.shipBy.getTime() - b.shipBy.getTime() : b.shipBy.getTime() - a.shipBy.getTime());
const PAGE = 100;

export function OrdersTable() {
  const { shown, view, setView, filter, reset } = useBoard();
  const { clearFocus } = useVoice();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [shown]);
  const allSites = filter.warehouse === "all";
  // The second line under the order number says where it is; with one warehouse chosen, it says what it is.
  const cols: { key: SortKey; label: string; w?: number; num?: boolean }[] = [
    { key: "id", label: "Order", w: 132 }, { key: "customer", label: "Customer" },
    { key: "priority", label: "Priority", w: 88 }, { key: "status", label: "Status", w: 186 }, { key: "shipBy", label: "Ship by", w: 114 }, { key: "owner", label: "Owner", w: 104 }, { key: "value", label: "Value", w: 96, num: true },
  ];
  const sorted = useMemo(() => [...shown].sort(sort ? (a, b) => CMP[sort.key](a, b) * sort.dir : byUrgency), [shown, sort]);
  const press = (key: SortKey) => setSort((s) => (s?.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "priority" || key === "value" ? -1 : 1 }));
  const n = shown.length;

  return (
    <section className="card tbl" data-voice-kpi="table" aria-label="Orders list">
      <div className="cap">
        <h2>{VIEW_LABEL[view]}</h2>
        <span>{n} {plural(n, "order", "orders")}</span>
        <span className="srt">
          {sort ? <>Sorted by {cols.find((c) => c.key === sort.key)!.label.toLowerCase()}<button className="link" onClick={() => setSort(null)}>Late first again</button></> : "Late first, then next to ship"}
        </span>
      </div>
      <div className="tbl-scroll">
        {n === 0 ? (
          <div className="none">
            <p>No orders match this.</p>
            {view !== "all"
              ? <button className="btn btn-sm" onClick={() => { setView("all"); clearFocus(); }}>Show all orders</button>
              : <button className="btn btn-sm" onClick={() => { reset(); clearFocus(); }}>Clear filters</button>}
          </div>
        ) : (
          <table>
            <colgroup>{cols.map((c) => <col key={c.key} style={c.w ? { width: c.w } : undefined} />)}</colgroup>
            <thead>
              <tr>
                {cols.map((c) => {
                  const on = sort?.key === c.key;
                  return (
                    <th key={c.key} className={`${c.num ? "num" : ""} ${on ? "sorted" : ""}`} aria-sort={on ? (sort!.dir === 1 ? "ascending" : "descending") : "none"}>
                      <button onClick={() => press(c.key)}>{c.label}{on ? (sort!.dir === 1 ? <ArrowUp size={14} /> : <ArrowDown size={14} />) : <ArrowUpDown size={14} />}</button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sorted.slice(0, limit).map((o) => {
                const late = daysLate(o);
                const today = isOpen(o) && startOfDay(o.shipBy).getTime() === TODAY.getTime();
                return (
                  <tr key={o.id}>
                    <td className="id">{o.id}<small>{allSites ? warehouseLabel(o.warehouse) : o.line}</small></td>
                    <td className="cust" title={`${o.customer}, ${o.carrier}`}>{o.customer}<small>{o.carrier}</small></td>
                    <td><PriorityMark priority={o.priority} /></td>
                    <td><StatusTag status={o.status} block={o.block} /></td>
                    <td>
                      {fmt(o.shipBy)}
                      {late ? <small className="late"><TriangleAlert size={14} strokeWidth={2} />{late} {plural(late, "day", "days")} late</small>
                        : today ? <small>Due today</small>
                        : o.shippedAt ? <small>Shipped {fmt(o.shippedAt)}</small> : null}
                    </td>
                    <td><span className="who"><Face name={o.owner} />{o.owner}</span></td>
                    <td className="num">${o.value.toLocaleString("en-US")}<small>{o.units} units</small></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {n > limit && (
          <div className="tbl-foot">
            Showing the first {limit} of {n} orders.
            <button className="btn btn-sm" onClick={() => setLimit((l) => l + PAGE)}>Show {Math.min(PAGE, n - limit)} more</button>
          </div>
        )}
      </div>
    </section>
  );
}
