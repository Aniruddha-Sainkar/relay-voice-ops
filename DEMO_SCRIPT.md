# Relay + Sage — demo & recording runbook

A white-label order-operations dashboard with a voice layer ("Sage"). Everything is
fictional and runs entirely in the browser — no backend, no LLM, no real data.

```bash
npm i && npm run dev     # → http://localhost:5300  (open in Google Chrome)
npm test                 # 42 table-driven parser cases, incl. misheard phrasings
```

## Before you record

| | |
|---|---|
| Browser | **Chrome, desktop**, tab focused (Web Speech API; animations pause in a background tab) |
| Window | 1440 px wide or more so the eight KPI cards sit on one row |
| Mic | Accept the permission prompt once, before recording |
| Reset | Reload the page for a clean session (clears filters, audit log, counters) |
| Insurance | Add **`?wizard=1`** to the URL — keys **1–7** fire each flow through the real pipeline, no mic needed |
| Dry run | Console: `Sage.simulate("show me past due orders for DC-02")` |

Push-to-talk only: hold **Space** (or press-and-hold the mic), speak, release. "Sage, …" is optional.

## The flows (≈ 90 seconds total)

**① "Sage, show me past due orders for DC-02"**
Filter rail → DC-02 (a removable chip docks beside the title). KPI numbers spring to the
filtered values; the page dims and the **Past ship-by** card is spotlit. Sage: *"N past-due
orders at DC-02 — … . K are blocked on documents. Want me to draft an email to the owners?"*
→ action card slides in bottom-right. Time-saved toast bottom-left (labeled *modeled*).

**② "What needs my attention today?"**
A three-sentence briefing; the spotlight **sweeps** Past ship-by → On hold → Critical in sync
with the sentences. Ends with a yes/no proposal.

**③ "How's on-time shipping trending for priority orders?"**
Priority filter applies; **On-time ship** card and the **trend chart** are spotlit together;
bars re-flow to the filtered data. Sage gives the current % and direction only.

**④ "Compare cycle time across warehouses"**
Ranked comparison panel (bottom-left): leader in green, laggard in red. Sage: winner,
laggard, gap in days.

**⑤ "Draft that email" → review → "Send it"**
Card → editable preview with *"This will be logged"* → second explicit confirm → *"Saved to
the outbox"* → an **Audit log** entry (top bar 📜): timestamp, *via Sage*, the exact utterance,
the parsed intent JSON, the action. Say **"cancel"** or **"edit"** at any step.

**⑥ "Report this to Bluebird Express"**
Carrier escalation preview, same two-step confirm.

## The three failure paths to show on camera

- **Half-sure:** say a carrier name badly ("filter to ridgeline…" mumbled). Sage asks
  *"Did you mean filter to Ridgeline Parcel?"* — answer "yes" or tap *Yes*.
- **Lost:** say gibberish. The strip shows *"I heard: …"* and re-prompts; the filters stay
  fully usable by mouse.
- **Barge-in guard:** while Sage is talking, tap the mic for < 250 ms — the read-back pauses
  and resumes. Hold it and speak — it stops. (`--barge-guard` token.)

## Where things live (for screenshots)

- `src/theme.css` — color tokens **plus** the voice-state and motion tokens
- `src/voice/intent/schema.ts` — the closed intent contract; the help panel is generated from it
- `src/voice/engine/readback.ts` — persona + every read-back template in one place
- `src/voice/ui/` — the six components: VoiceDock, Spotlight, Action (+Preview), AnswerStrip (Panels), AuditDrawer + HelpPopover (Drawers)
- `src/voice/__tests__/parser.test.ts` — the mishear table
