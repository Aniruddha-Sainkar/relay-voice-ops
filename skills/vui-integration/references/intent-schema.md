# Intent Schema: A Menu, Not a Genie

The intent schema is the deepest contract in a voice layer. It is structurally identical to a component's prop API: it defines exactly what the system accepts, it is testable, and it self-documents. Build it before any speech code.

## Shape

A closed TypeScript union with typed slots mapped to the host app's REAL data fields. Adapt this template to the app; do not invent capabilities the app lacks:

```ts
type VoiceIntent =
  | { type: "filter"; /* slots = the app's actual filter dimensions */
      category?: string; location?: string; status?: string; due?: "past_due" | "due_soon" | "recent" }
  | { type: "query_kpi"; kpi: KpiId }              // one enum member per real KPI
  | { type: "query_risk" }                          // composite "what needs my attention"
  | { type: "drill_item"; id?: string }
  | { type: "compare"; dimension: string; kpi: KpiId }
  | { type: "action_confirm" } | { type: "action_cancel" } | { type: "action_edit" }
  | { type: "reset" }                               // "clear filters" / "start over"
  | { type: "help" }                                // "what can I ask"
  | { type: "unknown"; transcript: string }         // first-class, with a designed response
```

Rules:
- Every slot value must map to something the app can actually do. If the app cannot filter by X, the schema has no X slot.
- `unknown` is a designed intent, not an error state. Its response offers the two nearest capabilities or hands back the GUI.
- Include `action_confirm` / `action_cancel` / `action_edit` so the confirmation gate works by voice at every step.

## Parser: Deterministic First, LLM Behind an Adapter

For demos and v1, build a deterministic client-side parser (rules + fuzzy matching). It cannot hallucinate, works on bad wifi, and is unit-testable. Put it behind the same adapter interface as a future LLM parser (utterance in, intent JSON out) so the swap costs nothing.

When an LLM parser is used later: system prompt lists the available dimensions and enumerated values; the model emits structured filter parameters only (use structured outputs / function calling). The LLM maps utterances to the closed schema; it never generates free-form queries.

## Fuzzy Matching Is Where Voice Lives or Dies

Speech-to-text mangles domain terms. Handle, at minimum:
- **Partial and nick names**: "ridgeline" for Ridgeline Parcel; first names for people.
- **Spoken numbers and codes**: "dee see two", "d c 2", "DC-02" all resolve to the same warehouse; "R O four eight one two zero" becomes `RO-48120` (merge digit runs before matching).
- **Domain terms heard phonetically**: "past do" / "passed due" / "over due" for "past due", "back orders" for "backorders"; build a mishearing dictionary and grow it from real transcripts.
- **Vocative prefix**: strip a leading assistant name ("Sage, show me...") before matching, but never require it; push-to-talk means no wake word is needed.
- **Aliases**: "Memphis" for DC-02, "medical" for Medical Supply; users speak in their language, not the schema's.

Use a small fuzzy library (e.g., Fuse.js) or hand-rolled normalized matching. Feed real misheard forms from mic testing back into the dictionary (see validation reference).

## Confidence Tiers

Attach a confidence score to every parse and route by tier:
- **High (~85%+)**: proceed, confirm implicitly in the read-back ("Filtered to fourteen active orders").
- **Middle (~40-85%)**: confirm explicitly with an either-or ("Did you mean DC-02?"). Two concrete options resolve faster than "please repeat that."
- **Low (below ~40%)**: show the raw transcript on screen and re-prompt.
- **Consequential actions ignore confidence**: always explicit confirm (see trust reference).

## Testing

Write a table-driven test file with 30+ cases before wiring speech:

```ts
const cases: Array<[utterance: string, expected: VoiceIntent]> = [
  ["show me late orders for product x", { type: "filter", category: "X", due: "past_due" }],
  ["sage show late orders for product x", { type: "filter", category: "X", due: "past_due" }], // vocative stripped
  ["past do orders at dee see two",       { type: "filter", location: "DC-02", due: "past_due" }], // mishear + spoken code
  ["what needs my attention today",      { type: "query_risk" }],
  ["never gonna give you up",            { type: "unknown", transcript: "never gonna give you up" }],
];
```

Cover: every intent, every slot, vocative on/off, spoken-number forms, at least 5 known mishearings, and 3+ genuinely out-of-scope utterances that must resolve to `unknown`.

## Self-Documenting Help

Generate the "things you can ask" panel from the schema (iterate the union, render an example utterance per intent). Never hand-write help content; hand-written help drifts from reality within two sprints.

## Unknown-Intent Logger

From day one, log every `unknown` parse (transcript + timestamp) to an inspectable list (a dev drawer is enough). Users will ask things nobody scripted; that log is the roadmap, written by users, for free. Review it after every test session and grow the schema or the fallback accordingly.

## Checklist

- [ ] Closed union, slots map to real app capabilities only
- [ ] unknown / confirm / cancel / edit / reset / help are all first-class intents
- [ ] Fuzzy dictionary covers names, spoken numbers, abbreviations, aliases, vocative
- [ ] Confidence tiers routed (implicit / explicit either-or / show-transcript)
- [ ] 30+ table-driven parser tests including mishearings and out-of-scope
- [ ] Help panel generated from the schema
- [ ] Unknown-intent logger running
