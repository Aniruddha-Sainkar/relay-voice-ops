// ── Board state: the dashboard's own filter state (voice drives THIS) ────────
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { applyFilter, computeKpis, EMPTY_FILTER, ORDERS, type Filter, type Kpis, type Order } from "./data/orders";

export type BoardApi = { filter: Filter; set: (p: Partial<Filter>) => void; reset: () => void; rows: Order[]; kpis: Kpis };
const Ctx = createContext<BoardApi | null>(null);

export function BoardProvider({ children }: { children: React.ReactNode }) {
  const [filter, setFilter] = useState<Filter>(EMPTY_FILTER);
  const set = useCallback((p: Partial<Filter>) => setFilter((f) => ({ ...f, ...p })), []);
  const reset = useCallback(() => setFilter(EMPTY_FILTER), []);
  const rows = useMemo(() => applyFilter(ORDERS, filter), [filter]);
  const kpis = useMemo(() => computeKpis(rows), [rows]);
  const value = useMemo(() => ({ filter, set, reset, rows, kpis }), [filter, set, reset, rows, kpis]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export function useBoard(): BoardApi {
  const c = useContext(Ctx);
  if (!c) throw new Error("useBoard outside BoardProvider");
  return c;
}
