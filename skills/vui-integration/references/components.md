# The Six Voice Components

These primitives carried an entire shipped voice layer. Build them isolated in a `voice/` module, consuming the host app's existing design tokens (spacing, radius, type, color). Only add tokens that are genuinely new (voice-state colors, motion values). Each component is a contract: named props, enumerated states, motion specs.

## 1. VoiceDock

The persistent mic affordance. Non-negotiable, because users constantly wonder whether the system is working or waiting; a visible state machine answers before they ask.

- **Five states**: `idle | listening | processing | speaking | confirming`. Every state visually distinct: pulse/waveform while listening (drive it from the mic analyser node if available), equalizer bars while speaking, spinner or shimmer while processing.
- **Live transcript** renders inside or above the dock as the user speaks, so they see exactly what was heard.
- **Activation**: push-to-talk (hold spacebar or press-and-hold the mic) as default; optionally a click-to-toggle mode. Never always-listening for v1.
- After parsing, the transcript morphs into interpreted filter chips (component 3) that fly to dock beside the app's existing filter bar. This transition is the "it understood me" moment; animate it.

## 2. SpotlightLayer

Focuses the on-screen element being spoken about, synchronized to the speech. When the voice says "three are blocked," the relevant card glows as the words land. The synchronization is where the perceived magic lives, and it doubles as comprehension support (simultaneous spoken + highlighted content helps everyone).

- Dim the page slightly (~30-40% scrim) and draw a focus ring/glow on the referenced element(s).
- **Sequential sweep** mode for multi-part answers: one ring at a time, advancing with the spoken segments. Sync via TTS boundary events where supported; otherwise time to estimated segment durations.
- Never trap focus. Esc or click anywhere dismisses. Keep the ring its own sub-component so choreographing a new target is configuration ("drop ring, point at element"), not new code.

## 3. Interpreted FilterChips

The verification surface. Show what the system understood as removable chips ("Category: X ×", "Status: Past Due ×") docked with the app's existing filters.

- Chips reflect the SHARED filter state, so mouse-driven filter changes appear here too. Label them neutrally ("Filters:"), not as assistant-owned; attribution belongs in the audit log.
- Click-removable, and removal writes back to the same state. A mishear is visible and fixable in one tap.

## 4. ActionCard

The proposed next step. 1-3 suggested actions, each with an icon, a one-line rationale grounded in the data ("3 items blocked on documents over 7 days"), and voice hints ("say 'draft the email'").

- Confirmable by voice or click, cancellable at every step.
- Slides in (bottom-right works well) after a read-back that ends in a proposal question.

## 5. AnswerStrip

Every spoken word rendered as on-screen text, with a replay button. This is accessibility parity made concrete: nobody without speakers, in an open office, or with hearing differences is excluded. Slim, dismissible, sits under the filter bar or above the dock.

## 6. AuditDrawer

The receipts: timestamp, utterance transcript, parsed intent, and the human's action per confirmed operation, plus session counters (queries answered, actions drafted, estimated time saved). Reachable from a small persistent icon. In serious enterprise contexts this is not a settings afterthought; it is the trust model surfaced (see trust reference).

## Supporting pieces

- **Confirmation preview modal**: editable draft of any consequential action, opened by the two-step gate.
- **First-run microdisclosure**: one-time note that the mic is push-to-talk only, where audio is processed, and what is kept (see trust reference).
- **HelpPopover**: "things you can ask", generated from the intent schema.
- **Value badge** (optional but persuasive): a subtle "~2m 40s saved" micro-badge after each fulfilled query. Keep the estimation model honest and in one adjustable constants file; cumulative totals go in the AuditDrawer.

## Integration Pattern: The Registration Bridge

Do not lift or fork the host app's state. Have the app publish its existing setters and computed metrics upward through a small context/registration bridge; the voice controller calls those setters and reads those metrics. This yields: one source of truth by construction, mouse behavior untouched, chips auto-synced, and typically only a handful of lines changed in the host component. Every spoken number must be computed from the same data and predicate functions the visual components use, ideally by importing the very same functions.

## Design Tokens To Add

- **Voice-state colors** in the semantic layer (`voice/listening`, `voice/speaking`, `voice/spotlight-glow`) so dark mode is inherited for free.
- **Motion values** as named constants (see conversation-design reference for the values).
- In Figma: variables + a variant set per component with property names matching the code props exactly, interactive components (after-delay loops) for the listening pulse, and string variables with collection modes for persona variants. The Figma prototype is for choreography review and Wizard-of-Oz theater; the coded build is where voice actually lives.

## Checklist

- [ ] All six components isolated under `voice/`, consuming host tokens
- [ ] VoiceDock: 5 distinct states, live transcript, push-to-talk
- [ ] Spotlight synced to speech, sequential sweep, never traps focus
- [ ] Chips reflect shared state, removable, neutral label
- [ ] ActionCard rationale grounded in real data; voice + click confirm
- [ ] AnswerStrip gives text parity for every spoken word, with replay
- [ ] AuditDrawer + preview modal + first-run disclosure present
- [ ] Registration bridge; zero regressions to mouse/keyboard behavior
