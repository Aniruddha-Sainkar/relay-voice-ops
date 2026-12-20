// ── Board state: the dashboard's own filter state (voice drives THIS) ────────
// `filter` is what every number on the page is counted from, and what Sage reads
// back. `view` only narrows the list under the numbers (Past ship-by, On hold…),
// with the same predicates the numbers use, so a tab's count is its row count.
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { applyFilter, blockedOn, computeKpis, dueToday, EMPTY_FILTER, isOpen, ORDERS, pastDue, type Filter, type Kpis, type Order } from "./data/orders";

export type View = "all" | "open" | "pastDue" | "dueToday" | "hold" | "critical" | "stock";
export const VIEW_LABEL: Record<View, string> = {
  all: "All orders", open: "Not shipped", pastDue: "Past ship-by", dueToday: "Due today", hold: "On hold", critical: "Critical", stock: "Waiting on stock",
};
/** A spoken answer about one group of orders (its focus) opens that group in the list. */
export const FOCUS_VIEW: Record<string, View> = { "Past due": "pastDue", Critical: "critical", "Due today": "dueToday" };
export function viewRows(rows: Order[], view: View): Order[] {
  switch (view) {
    case "open": return rows.filter(isOpen);
    case "pastDue": return pastDue(rows);
    case "dueToday": return dueToday(rows);
    case "hold": return rows.filter((o) => isOpen(o) && o.block !== "none");
    case "critical": return rows.filter((o) => isOpen(o) && o.priority === "Critical");
    case "stock": return blockedOn(rows, "stock");
    default: return rows;
  }
}

export type BoardApi = {
  filter: Filter; set: (p: Partial<Filter>) => void; reset: () => void; rows: Order[]; kpis: Kpis;
  view: View; setView: (v: View) => void; shown: Order[];
};
const Ctx = createContext<BoardApi | null>(null);

export function BoardProvider({ children }: { children: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>(EMPTY_FILTER);
  const [view, setView] = useState<View>("all");
  const set = useCallback((p: Partial<Filter>) => setFilter((f) => ({ ...f, ...p })), []);
  const reset = useCallback(() => { setFilter(EMPTY_FILTER); setView("all"); }, []);
  const rows = useMemo(() => applyFilter(ORDERS, filter), [filter]);
  const kpis = useMemo(() => computeKpis(rows), [rows]);
  const shown = useMemo(() => viewRows(rows, view), [rows, view]);
  const value = useMemo(() => ({ filter, set, reset, rows, kpis, view, setView, shown }), [filter, set, reset, rows, kpis, view, shown]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useBoard(): BoardApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useBoard outside BoardProvider");
  return c;
}
