# Relay + Sage — a voice layer on a dense operations dashboard

A white-label demo of a **push-to-talk voice layer** sitting on top of an existing, dense order-operations board. Everything is fictional and runs entirely in the browser: no backend, no LLM, no real data.

It's the companion build for the article *"I shipped a voice layer on a dense operations dashboard. Here's what it did to the design system."* — the client work can't be shown, so this rebuilds the same six components, two token families, intent contract, motion values and failure paths on a made-up domain.

![Sage answering "show me past due orders for DC-02": the DC-02 chip docked beside the title, the Past ship-by card spotlit, the read-back in the answer strip, and an action card proposing an email to the owners.](article-assets/app-02-hero-past-due.png)

## Try it

**Watch the 90-second demo:** https://youtu.be/6vVuuVnoZvo

**Live demo:** https://aniruddha-sainkar.github.io/relay-voice-ops/ — open in **Google Chrome** on desktop (it uses the Web Speech API).

Hold **Space** (or press-and-hold the mic) and say one of:

- *"Sage, show me past due orders for DC-02"*
- *"What needs my attention today?"*
- *"How's on-time shipping trending for priority orders?"*
- *"Compare cycle time across warehouses"*
- *"Draft that email"* → review → *"Send it"*

No mic? Add **`?wizard=1`** to the URL and press keys **1–7** — each fires a flow through the real parser. Or open the console and run `Sage.simulate("show me past due orders for DC-02")`.

## Run it locally

```bash
npm install
npm run dev      # → http://localhost:5300
npm test         # 42 table-driven parser cases, incl. misheard phrasings
```

## What's in here

The design-system ideas the article is about, in code:

| Idea | Where |
|---|---|
| **The contract** — a closed set of intents with typed slots; the help panel is generated from it | [`src/voice/intent/schema.ts`](src/voice/intent/schema.ts) |
| **Deterministic parser** — rules + fuzzy matching, no model; transcript normalisation for STT mishears (*"dee see two"* → `dc-02`) | [`src/voice/intent/`](src/voice/intent/) |
| **The mishear table** — 42 phrasings that must parse correctly | [`src/voice/__tests__/parser.test.ts`](src/voice/__tests__/parser.test.ts) |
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

## Stack

Vite · React 18 · TypeScript · GSAP (spotlight glide, KPI count-up) · Web Speech API · Vitest. Chrome desktop is the target; push-to-talk only, nothing listens until you hold the key.

## License

MIT — see [LICENSE](LICENSE). Relay, Sage, the warehouses, carriers, customers and orders are all invented.
