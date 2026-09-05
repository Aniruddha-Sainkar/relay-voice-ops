// ── The dense board: KPI strip, trend chart, orders table ────────────────────
import { fmt, trend, type Order } from "../data/orders";
import { useBoard } from "../store";
import { AnimatedNumber } from "./AnimatedNumber";
import { InterpretedChips } from "../voice/ui/Panels";

type Tone = "danger" | "warn" | "ok" | "info" | "muted";
const toneColor: Record<Tone, string> = { danger: "var(--danger)", warn: "var(--warn)", ok: "var(--primary-700)", info: "var(--info)", muted: "var(--ink)" };

function Kpi({ id, label, value, suffix, decimals, tone = "muted", foot }: { id: string; label: string; value: number; suffix?: string; decimals?: number; tone?: Tone; foot?: string }) {
  const hot = value > 0 && (tone === "danger" || tone === "warn");
  return (
    <div data-voice-kpi={id} className="card" style={{ padding: "12px 14px", minWidth: 0 }}>
      <div style={{ fontSize: 12, color: "var(--ink-3)", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</div>
      <div className="mono" style={{ fontSize: 26, fontWeight: 600, marginTop: 4, color: hot ? toneColor[tone] : "var(--ink)", letterSpacing: "-0.02em" }}>
        <AnimatedNumber value={value} suffix={suffix} decimals={decimals} />
      </div>
      {foot && <div style={{ fontSize: 11.5, color: "var(--ink-4)", marginTop: 2 }}>{foot}</div>}
    </div>
  );
}

export function KpiStrip() {
  const { kpis: k } = useBoard();
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(128px, 1fr))", gap: 10 }}>
      <Kpi id="open" label="Open orders" value={k.open} foot="Not yet shipped" />
      <Kpi id="pastDue" label="Past ship-by" value={k.pastDue} tone="danger" foot="Missed date, still open" />
      <Kpi id="blocked" label="On hold" value={k.exceptions} tone="warn" foot={`${k.blockedDocs} docs · ${k.creditHolds} credit · ${k.backorders} stock`} />
      <Kpi id="critical" label="Critical open" value={k.critical} tone="warn" foot="Priority: Critical" />
      <Kpi id="shipped" label="Shipped · 24h" value={k.shipped24h} tone="ok" foot="Left the dock" />
      <Kpi id="onTime" label="On-time ship" value={k.onTimePct} suffix="%" tone="ok" foot="Shipped by ship-by" />
      <Kpi id="cycle" label="Avg cycle" value={k.avgCycle} suffix="d" decimals={1} foot="Order → ship" />
      <Kpi id="backorders" label="Backorders" value={k.backorders} tone="warn" foot="Waiting on stock" />
    </div>
  );
}

export function TrendChart() {
  const { rows } = useBoard();
  const data = trend(rows, 14);
  const max = Math.max(4, ...data.map((d) => d.shipped));
  const W = 100, H = 100;
  const line = data.map((d, i) => `${(i / (data.length - 1)) * W},${H - (d.onTimePct / 100) * H}`).join(" ");
  return (
    <div data-voice-kpi="trend" className="card" style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10, minHeight: 190 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <div>
          <div style={{ fontSize: 13.5, fontWeight: 600 }}>Throughput & on-time · last 14 days</div>
          <div style={{ fontSize: 12, color: "var(--ink-3)" }}>Bars: orders shipped per day · Line: on-time %</div>
        </div>
        <div style={{ display: "flex", gap: 12, fontSize: 11.5, color: "var(--ink-3)" }}>
          <span><i style={{ display: "inline-block", width: 10, height: 10, background: "var(--primary-200)", borderRadius: 2, marginRight: 5, verticalAlign: -1 }} />Shipped</span>
          <span><i style={{ display: "inline-block", width: 10, height: 2, background: "var(--info)", marginRight: 5, verticalAlign: 3 }} />On-time %</span>
        </div>
      </div>
      <div style={{ position: "relative", flex: 1, minHeight: 120 }}>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "flex-end", gap: 5 }}>
          {data.map((d, i) => (
            <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
              <div title={`${d.label}: ${d.shipped} shipped · ${d.onTimePct}% on time`} style={{ width: "100%", height: `${(d.shipped / max) * 100}%`, background: i === data.length - 1 ? "var(--primary)" : "var(--primary-200)", borderRadius: "4px 4px 2px 2px", transition: "height var(--motion-slow) var(--ease-out), background 200ms ease", minHeight: 2 }} />
              <span style={{ fontSize: 9.5, color: "var(--ink-4)", whiteSpace: "nowrap" }}>{i % 2 ? "" : d.label.split(" ")[1]}</span>
            </div>
          ))}
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ position: "absolute", inset: "0 0 16px 0", width: "100%", height: "calc(100% - 16px)", pointerEvents: "none" }}>
          <polyline points={line} fill="none" stroke="var(--info)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" style={{ transition: "all var(--motion-slow) var(--ease-out)" }} />
        </svg>
      </div>
    </div>
  );
}

const statusTone = (s: Order["status"]): Tone => (s === "On hold" ? "warn" : s === "Shipped" || s === "Delivered" ? "ok" : s === "Packed" ? "info" : "muted");
export function OrdersTable() {
  const { rows } = useBoard();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const isLate = (o: Order) => (o.status === "Open" || o.status === "Picking" || o.status === "Packed" || o.status === "On hold") && o.shipBy < today;
  const shown = [...rows].sort((a, b) => Number(isLate(b)) - Number(isLate(a)) || a.shipBy.getTime() - b.shipBy.getTime());
  return (
    <div data-voice-kpi="table" className="card" style={{ overflow: "hidden", display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px 16px", borderBottom: "1px solid var(--line)" }}>
        <div style={{ fontSize: 13.5, fontWeight: 600 }}>Orders <span className="mono" style={{ color: "var(--ink-4)", fontWeight: 500, marginLeft: 6 }}>{rows.length}</span></div>
        <div style={{ fontSize: 12, color: "var(--ink-3)" }}>Late first · then by ship-by</div>
      </div>
      <div style={{ overflow: "auto", maxHeight: 420 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ position: "sticky", top: 0, background: "var(--surface-2)", zIndex: 1 }}>
              {["Order", "Customer", "Line", "Warehouse", "Carrier", "Priority", "Status", "Ship-by", "Owner", "Value"].map((h, i) => (
                <th key={h} style={{ textAlign: i === 9 ? "right" : "left", padding: "8px 12px", fontSize: 11, fontWeight: 700, letterSpacing: ".05em", textTransform: "uppercase", color: "var(--ink-3)", borderBottom: "1px solid var(--line)", whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, 120).map((o) => {
              const late = isLate(o);
              return (
                <tr key={o.id} style={{ borderBottom: "1px solid var(--line-2)", background: late ? "#fff7f7" : "transparent" }}>
                  <td className="mono" style={{ padding: "8px 12px", fontWeight: 600, color: late ? "var(--danger)" : "var(--ink)" }}>{o.id}</td>
                  <td style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>{o.customer}</td>
                  <td style={{ padding: "8px 12px", color: "var(--ink-2)" }}>{o.line}</td>
                  <td className="mono" style={{ padding: "8px 12px" }}>{o.warehouse}</td>
                  <td style={{ padding: "8px 12px", color: "var(--ink-2)", whiteSpace: "nowrap" }}>{o.carrier}</td>
                  <td style={{ padding: "8px 12px" }}><span className={`tag ${o.priority === "Critical" ? "tag-danger" : o.priority === "Priority" ? "tag-warn" : "tag-muted"}`}>{o.priority}</span></td>
                  <td style={{ padding: "8px 12px" }}><span className={`tag tag-${statusTone(o.status)}`}>{o.status}{o.block !== "none" ? ` · ${o.block}` : ""}</span></td>
                  <td className="mono" style={{ padding: "8px 12px", color: late ? "var(--danger)" : "var(--ink-2)", fontWeight: late ? 600 : 400 }}>{fmt(o.shipBy)}</td>
                  <td style={{ padding: "8px 12px", color: "var(--ink-2)" }}>{o.owner}</td>
                  <td className="mono" style={{ padding: "8px 12px", textAlign: "right", color: "var(--ink-2)" }}>${o.value.toLocaleString()}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BoardHeader() {
  const { rows } = useBoard();
  return (
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 16, marginBottom: 14, flexWrap: "wrap" }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" }}>Order board</h1>
        <div style={{ fontSize: 13, color: "var(--ink-3)", marginTop: 3 }}>{rows.length} orders in view · updated just now</div>
      </div>
      <InterpretedChips />
    </div>
  );
}
