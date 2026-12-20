// ── The contract: a closed set of intents with typed slots ───────────────────
// This IS the voice layer's prop API. It defines exactly what the system
// accepts, it is testable against misheard phrasings, and the "Things you can
// ask" panel is generated from it — so help never drifts from reality.
// A menu, not a genie.

import type { Carrier, Priority, ProductLine, Status, WarehouseId } from "../../data/orders";

export type DueSlot = "past_due" | "due_today" | "shipped_24h";
export type KpiKey = "open" | "past_due" | "blocked" | "on_time" | "cycle_time" | "backorders" | "shipped" | "critical";
export type CompareDim = "warehouse" | "carrier" | "line";
export type CompareKpi = "cycle_time" | "on_time" | "past_due";

export type FilterSlots = {
  warehouse?: WarehouseId;
  carrier?: Carrier;
  line?: ProductLine;
  status?: Status;
  priority?: Priority;
  due?: DueSlot;
};

/** Heard correctly, but not on the menu. The reason picks the sentence, so nobody is told "I didn't catch that" when Sage did. */
export type Refusal = { why: "cannot" | "leave_out" | "one_warehouse" | "no_such_place"; word?: string };

export type VoiceIntent =
  | ({ type: "filter" } & FilterSlots)
  | ({ type: "query_kpi"; kpi: KpiKey; reason?: "docs" | "credit" } & FilterSlots)
  | { type: "query_risk" }
  | { type: "compare"; dimension: CompareDim; kpi: CompareKpi }
  | { type: "drill_order"; orderId: string }
  | { type: "action_confirm" }
  | { type: "action_cancel" }
  | { type: "action_edit" }
  | { type: "reset" }
  | { type: "help" }
  | { type: "unknown"; transcript: string; refusal?: Refusal };

export type ParseResult = {
  intent: VoiceIntent;
  confidence: number; // 0..1
  trace: string[];
  normalized: string;
};

/* ── Confidence tiers (a token, not a magic number) ───────────────────────────
   ≥ SURE      → proceed and read back
   ≥ UNSURE    → ask "Did you mean …?" before acting
   <  UNSURE   → show the transcript and re-prompt                         */
export const CONFIDENCE = { SURE: 0.8, UNSURE: 0.55 } as const;

/** Help panel content is generated from this table — one source of truth. */
export const INTENT_EXAMPLES: { group: string; intents: VoiceIntent["type"][]; examples: string[] }[] = [
  { group: "Filter the board", intents: ["filter"], examples: ["Show me past due orders for DC-02", "Critical orders at Newark", "Filter to Bluebird Express", "Medical supply orders on hold"] },
  { group: "Ask a number", intents: ["query_kpi"], examples: ["How's on-time shipping trending for priority orders?", "How many orders are blocked on documents?", "What's our average cycle time?", "How many shipped in the last 24 hours?"] },
  { group: "Triage", intents: ["query_risk", "compare"], examples: ["What needs my attention today?", "What's slipping?", "Compare cycle time across warehouses", "Compare on-time by carrier"] },
  { group: "Act (always confirmed)", intents: ["action_confirm", "action_cancel", "action_edit"], examples: ["Draft that email", "Report this to the carrier", "Send it", "Cancel"] },
  { group: "Housekeeping", intents: ["reset", "help", "drill_order"], examples: ["Clear filters", "Open order RO-48120", "What can I ask?"] },
];
