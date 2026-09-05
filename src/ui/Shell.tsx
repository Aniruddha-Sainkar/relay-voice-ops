// ── Dashboard shell: top bar + left facet rail ───────────────────────────────
import { ScrollText, HelpCircle, Bell, Search } from "lucide-react";
import { CARRIERS, ORDERS, PRIORITIES, PRODUCT_LINES, STATUSES, WAREHOUSES, type Filter } from "../data/orders";
import { useBoard } from "../store";
import { useVoice } from "../voice/engine/controller";

function Mark() {
  return (
    <div style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(140deg, #10b981, #047857)", display: "grid", placeItems: "center", boxShadow: "0 3px 10px -4px rgba(5,150,105,.8)" }}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 12h6l2-5 3 10 2-5h3" />
      </svg>
    </div>
  );
}

export function TopBar() {
  const v = useVoice();
  const tabs = ["Orders", "Shipments", "Carriers", "Inventory", "Reports"];
  return (
    <header style={{ height: 56, display: "flex", alignItems: "center", gap: 22, padding: "0 20px", background: "var(--surface)", borderBottom: "1px solid var(--line)", position: "sticky", top: 0, zIndex: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Mark />
        <div style={{ lineHeight: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15, letterSpacing: "-0.01em" }}>Relay</div>
          <div style={{ fontSize: 10.5, color: "var(--ink-3)", fontWeight: 600, letterSpacing: ".06em", textTransform: "uppercase", marginTop: 2 }}>Order Operations</div>
        </div>
      </div>
      <nav style={{ display: "flex", gap: 2 }}>
        {tabs.map((t, i) => (
          <span key={t} style={{ padding: "8px 11px", borderRadius: 8, fontSize: 13.5, fontWeight: i === 0 ? 600 : 500, color: i === 0 ? "var(--ink)" : "var(--ink-3)", background: i === 0 ? "var(--surface-2)" : "transparent", cursor: "default" }}>{t}</span>
        ))}
      </nav>
      <div style={{ flex: 1, maxWidth: 360, marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, height: 34, borderRadius: 8, border: "1px solid var(--line)", background: "var(--surface-2)", padding: "0 10px", color: "var(--ink-4)", fontSize: 13 }}>
        <Search size={14} /> Search orders, customers…
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
        <IconBtn label="Things you can ask Sage" onClick={() => v.setHelpOpen(true)}><HelpCircle size={17} /></IconBtn>
        <IconBtn label="Audit log" onClick={() => v.setAuditOpen(true)} badge={v.audit.length || undefined}><ScrollText size={17} /></IconBtn>
        <IconBtn label="Notifications"><Bell size={17} /></IconBtn>
        <div style={{ width: 30, height: 30, borderRadius: 999, background: "linear-gradient(140deg,#cbd5e1,#64748b)", color: "#fff", display: "grid", placeItems: "center", fontSize: 11.5, fontWeight: 700, marginLeft: 6 }}>JR</div>
      </div>
    </header>
  );
}
function IconBtn({ label, onClick, children, badge }: { label: string; onClick?: () => void; children: React.ReactNode; badge?: number }) {
  return (
    <button aria-label={label} title={label} onClick={onClick} style={{ position: "relative", width: 34, height: 34, borderRadius: 8, border: "none", background: "transparent", color: "var(--ink-3)", cursor: "pointer", display: "grid", placeItems: "center" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--surface-2)")} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
      {children}
      {badge ? <span style={{ position: "absolute", top: 4, right: 4, minWidth: 15, height: 15, borderRadius: 999, background: "var(--primary)", color: "#fff", fontSize: 9.5, fontWeight: 700, display: "grid", placeItems: "center", padding: "0 3px" }}>{badge}</span> : null}
    </button>
  );
}

type Facet<K extends keyof Filter> = { key: K; label: string; options: readonly string[]; render?: (o: string) => string };
export function FilterRail() {
  const { filter, set, reset } = useBoard();
  const facets: Facet<keyof Filter>[] = [
    { key: "warehouse", label: "Warehouse", options: WAREHOUSES.map((w) => w.id), render: (o) => `${o} · ${WAREHOUSES.find((w) => w.id === o)?.city}` },
    { key: "carrier", label: "Carrier", options: CARRIERS },
    { key: "line", label: "Product line", options: PRODUCT_LINES },
    { key: "status", label: "Status", options: STATUSES },
    { key: "priority", label: "Priority", options: PRIORITIES },
  ];
  const count = (k: keyof Filter, o: string) => ORDERS.filter((x) => (x as any)[k] === o).length;
  const active = Object.values(filter).filter((v) => v !== "all").length;
  return (
    <aside data-voice-kpi="filters" style={{ width: 236, flexShrink: 0, background: "var(--surface)", borderRight: "1px solid var(--line)", padding: "16px 14px", overflowY: "auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", color: "var(--ink-3)" }}>Filters {active ? <span className="tag tag-ok" style={{ marginLeft: 6 }}>{active}</span> : null}</div>
        {active > 0 && <button className="chip" onClick={reset} style={{ padding: "3px 8px" }}>Clear</button>}
      </div>
      {facets.map((f) => (
        <div key={f.key} style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "var(--ink-2)", marginBottom: 6 }}>{f.label}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {["all", ...f.options].map((o) => {
              const on = (filter as any)[f.key] === o;
              return (
                <button key={o} onClick={() => set({ [f.key]: o } as any)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "6px 8px", borderRadius: 7, border: "none", cursor: "pointer", textAlign: "left", fontSize: 13, fontWeight: on ? 600 : 500, color: on ? "var(--primary-700)" : "var(--ink-2)", background: on ? "var(--primary-50)" : "transparent", transition: "background var(--motion-fast) ease, color var(--motion-fast) ease" }}
                  onMouseEnter={(e) => { if (!on) e.currentTarget.style.background = "var(--surface-2)"; }} onMouseLeave={(e) => { if (!on) e.currentTarget.style.background = "transparent"; }}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 999, background: on ? "var(--primary)" : "var(--line)", flexShrink: 0 }} />
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o === "all" ? "All" : f.render ? f.render(o) : o}</span>
                  </span>
                  <span className="mono" style={{ fontSize: 11, color: "var(--ink-4)" }}>{o === "all" ? ORDERS.length : count(f.key, o)}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </aside>
  );
}
