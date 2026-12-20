#  Voice User Interface (VUI) for dense dashboards

![Relay demo: hold Space, ask "show me past due orders for DC-02", the filter applies, the numbers count up, a spotlight lands on the Past ship-by card, Sage proposes an email, and the draft is reviewed before anything is logged.](article-assets/relay-demo.gif)

**Hold Space. Ask. The board answers** — filters apply, numbers count up, a spotlight lands on the right card, and nothing sends without your yes.

Relay is a white-label demo of a **push-to-talk voice layer** on top of an existing, dense order-operations board, with an assistant called **Sage**. Everything is fictional and runs entirely in the browser: no backend, no LLM, no real data. It's the companion build for the article *"I shipped a voice layer on a dense operations dashboard. Here's what it did to the design system."*

**▶ Try it now (Chrome desktop):** https://aniruddha-sainkar.github.io/relay-voice-ops/ · No mic? Add `?wizard=1` and press **1–7**.

**🎬 90-second walkthrough with voice:** https://youtu.be/6vVuuVnoZvo

## 60-second quickstart

1. Open the demo link above in Google Chrome.
2. Hold **Space** and say: *"Sage, show me past due orders for DC-02."*
3. Say *"draft the email"*, review the preview, then *"send it"* — and open the **Audit log** (📜, top right) to see what was recorded.

More things to say: *"What needs my attention today?"* · *"How's on-time shipping trending for priority orders?"* · *"Compare cycle time across warehouses"* · *"Report this to Bluebird Express"* · *"What can I ask?"*

## Use this on **your** dashboard — the skill

The playbook Relay was built from ships in this repo as a reusable skill: [`skills/vui-integration/`](skills/vui-integration/). Copy that folder into your project's `.claude/skills/` and ask Claude Code for a voice layer; it loads on its own. Full instructions [below](#add-voice-to-your-own-product--the-skill).

## Run it locally

```bash
npm install
npm run dev      # → http://localhost:5300
npm test         # 124 cases: the mishear table, and plain questions whose answers must match the cards
```

## What's in here

The design-system ideas the article is about, in code:

| Idea | Where |
|---|---|
| **The contract** — a closed set of intents with typed slots; the help panel is generated from it | [`src/voice/intent/schema.ts`](src/voice/intent/schema.ts) |
| **Deterministic parser** — rules + fuzzy matching, no model; transcript normalisation for STT mishears (*"dee see two"* → `dc-02`) | [`src/voice/intent/`](src/voice/intent/) |
| **The mishear table** — 42 phrasings that must parse correctly | [`src/voice/__tests__/parser.test.ts`](src/voice/__tests__/parser.test.ts) |
| **The answer table** — 82 checks: the number Sage says is the number on the card, what it cannot do it says, and every sentence in the help panel works | [`src/voice/__tests__/answers.test.ts`](src/voice/__tests__/answers.test.ts) |
| **Voice-state + motion tokens**, next to colour | [`src/theme.css`](src/theme.css) |
| **Read-back strings as tokens** — one persona, one template file, four writing rules | [`src/voice/engine/readback.ts`](src/voice/engine/readback.ts) |
| **Confidence tiers, barge-in guard, two-step confirm, audit log** | [`src/voice/engine/controller.tsx`](src/voice/engine/controller.tsx) |
| **The six components** — VoiceDock, Spotlight, ActionCard (+ preview), AnswerStrip, AuditDrawer, HelpPopover | [`src/voice/ui/`](src/voice/ui/) |
| **"Time saved" model** — every assumption in one place, labelled as a model | [`src/voice/engine/savings.ts`](src/voice/engine/savings.ts) |

The Figma library pages (tokens, components, intent contract, motion, failure paths) are exported in [`article-assets/`](article-assets/). Recording notes are in [`DEMO_SCRIPT.md`](DEMO_SCRIPT.md).

## Add voice to your own product — the skill

The playbook Relay was built from is in [`skills/vui-integration/`](skills/vui-integration/): a `SKILL.md` with the six non-negotiable principles and a seven-step workflow, plus reference files for the intent schema, the six components, conversation + motion design, speech I/O architecture, the trust/compliance layer, and validation. It's written for an AI coding agent to read before touching your codebase, and it works just as well as a checklist for a design team.

- **Claude Code:** copy the folder to `.claude/skills/vui-integration/` in your project (or `~/.claude/skills/` for every project), then ask for a voice layer — the skill loads on its own.
- **Claude.ai:** upload [`skills/vui-integration.skill`](skills/vui-integration.skill) under Settings → Capabilities → Skills.
- **Anything else:** it's Markdown. Read it, or paste it into whatever you use.
- **Just want the checklist?** [`VUI-Design-System-Checklist.pdf`](article-assets/VUI-Design-System-Checklist.pdf) — eight slides, fifty checkboxes, the six principles plus one list per layer.

## Stack

Vite · React 18 · TypeScript · GSAP (spotlight glide, KPI count-up) · Web Speech API · Vitest. Chrome desktop is the target; push-to-talk only, nothing listens until you hold the key.

## License

MIT — see [LICENSE](LICENSE). Relay, Sage, the warehouses, carriers, customers and orders are all invented. The people in the portraits do not exist: the pictures were generated on a local machine with FLUX.1-schnell (Apache 2.0).
