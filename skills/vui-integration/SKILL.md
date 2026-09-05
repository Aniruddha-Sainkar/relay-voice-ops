---
name: vui-integration
description: "Add a production-quality voice interaction layer (VUI) to an existing dashboard, web app, or data-dense interface, following researched multimodal best practices. Use this skill whenever the user wants to integrate voice, add a voice assistant, make an app \"listen\" or \"talk\", build a Jarvis-like experience, voice-enable filters or search, add speech-to-text or text-to-speech to a UI, prototype a voice UX, or mentions VUI, voice UI, multimodal, voice commands, read-back, push-to-talk, or a voice agent on top of a dashboard. Also use it when reviewing or improving an existing voice feature. It encodes the full design system for voice: components, conversation rules, intent schema, failure handling, confirmation gates, audit trails, accessibility, and demo hardening."
---

# VUI Integration

Build voice as a **layer over an existing UI**, never a replacement for it. This skill encodes hard-won research and a shipped reference implementation: the multimodal division of labor, the six voice components, conversation and motion rules, a closed intent schema pattern, failure-first design, and the trust model that makes voice acceptable in serious enterprise contexts.

## The Non-Negotiable Principles

Apply these to every decision. When a user request conflicts with one, explain the trade-off before proceeding.

1. **Voice for intent, screen for information density.** Voice is the fastest way to ask; the screen is the only sane way to show many rows. Never read a table or list aloud. Read back the count and the exception, then stop. Every spoken response must pass the one-breath test (fits in one spoken breath, 2-3 short sentences max).
2. **One source of truth.** Voice and mouse write to the same state. Every spoken number must be computed from the same data and predicates as the on-screen components. The read-back can never disagree with the screen; the day it says fourteen while the screen shows twelve, user trust is gone permanently. Structure the code so this is impossible, not merely tested.
3. **Multimodal parity.** Every voice action has a visible, clickable equivalent, and every spoken output has an on-screen text equivalent. The existing GUI remains 100% functional with voice unavailable (unsupported browser, denied mic, noisy room). Voice augments; it never gates.
4. **A menu, not a genie.** Use a closed intent schema mapped to the product's real data model. Do not build open-ended "ask me anything." A constrained system can be tested against misheard phrasings and never hallucinates; a guessing assistant loses trust on day one.
5. **It drafts, you sign.** Anything that commits, sends, or flags goes through a two-step gate: proposal card, then editable preview, then explicit confirm. Nothing auto-sends, ever. Log every confirmed action.
6. **Design the unhappy path first.** Speech recognition will mishear. Repair with concrete options ("Product X or product Y?"), never dead-end ("I didn't understand"). A failed utterance hands the user back the interface they already know.

## Workflow

Follow this sequence. Do not skip step 1.

### Step 1: Understand the host application

Before writing any voice code, read the target app's data model, filter/state management, and existing components. Identify:
- The state the voice layer will drive (filters, selections, views). Plan to drive the app's **existing setters** via a thin bridge (context ref or registration pattern), not a parallel state. This is what guarantees one source of truth and zero regressions.
- The entities users will speak: names, codes, categories, dates. These become intent slots and the fuzzy-match dictionary.
- The 4-8 highest-value questions users answer with this UI today by clicking. These become the hero utterances.

### Step 2: Define the intent schema

Read `references/intent-schema.md`. Produce a closed TypeScript union of intents with typed slots mapped to real data fields, a synonym/fuzzy-matching plan (partial names, spoken numbers, misheard forms), and a table-driven test file with 30+ utterance variants. The "things you can ask" help UI must be generated from this schema so it never drifts.

### Step 3: Build the six components

Read `references/components.md`. Implement, isolated in a `voice/` module: VoiceDock (5 states + live transcript), SpotlightLayer, interpreted FilterChips, ActionCard, AnswerStrip, AuditDrawer. Consume the host app's existing design tokens; only add what is genuinely new.

### Step 4: Wire conversation + motion

Read `references/conversation-design.md`. Centralize read-back templates, persona, confirmation phrasings, recovery lines, and confidence thresholds in one constants module (conversation tokens). Apply the motion values there too (transitions 200-400ms ease-out, count-up springs, spotlight dwell synced to speech, ~250ms barge-in guard, respect prefers-reduced-motion).

### Step 5: Implement speech I/O behind adapters

Read `references/implementation.md`. STT, TTS, and intent parsing each sit behind a thin adapter interface so engines can be swapped (Web Speech API today, realtime voice API later) without touching the experience. Default to push-to-talk, never always-listening.

### Step 6: Add the trust layer

Read `references/trust-and-compliance.md`. Two-step confirm gates on consequential actions, the audit trail (utterance + parsed intent + human approval), privacy disclosure, and accessibility requirements. In compliance-heavy environments this section is the difference between a demo and something deployable.

### Step 7: Harden and validate

Read `references/validation.md`. Real-microphone testing at demo pace, the unknown-intent logger, a hidden wizard mode (`?wizard=1`) as live-demo insurance, a presenter demo script with recovery lines, and the metrics that prove value (time-to-insight vs manual, intent match rate, recovery success).

## Scope Calibration

- **Full integration** (default): all 7 steps.
- **Prototype/demo**: steps 1-5 plus wizard mode from step 7; simplify the audit trail to a visible log. Never cut the confirm gate or the touch fallback; those are cheap and they are the trust story.
- **Review of an existing voice feature**: audit against the six principles and the checklists at the end of each reference file; report gaps ranked by trust impact.

## Deliverables Checklist

A complete integration ships: working voice layer with zero regressions to mouse/keyboard behavior; intent parser test suite; hero utterances verified end to end; demo script with recovery lines and wizard fallback; a short architecture note documenting the adapter interfaces and how to swap engines.
