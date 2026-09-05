# Trust, Safety, Accessibility, and Compliance

Trust is the product. A voice layer that users do not trust gets turned off in a week. This reference covers the gates, records, disclosures, and access requirements that make voice acceptable to careful, skeptical professionals, and mandatory in regulated environments.

## The Two-Step Gate (Consequential Actions)

Consequential = anything that commits, sends, flags, or otherwise leaves the app. Regardless of parse confidence:

1. **Proposal**: read back the EXACT action with recipient and payload summary, while an ActionCard shows the same in text. End with a question.
2. **Preview**: on "confirm"/click, open an editable preview (the full draft in an editable field) with a note that the action will be logged.
3. **Explicit second confirm** ("Send it" / button) performs the commit. "Cancel" and "edit" work by voice and click at every step.

Nothing auto-sends. Ever. Frame: the assistant is a brilliant intern; it drafts, the human signs. Present the human-in-the-loop gate as the FEATURE, not a limitation; it is exactly what makes voice acceptable where stakes are real.

Implementation cautions from a shipped build: clear any pending proposal when a new query arrives (stale proposals firing on a later "confirm" is a real and dangerous bug), and if a second proposal supersedes a first, cancel the first explicitly.

## The Audit Trail

Every confirmed action writes an entry: timestamp, authenticated user, the ORIGINATING utterance transcript, the parsed intent (JSON), the drafted content, and the human's approval. Distinguish AI-drafted content from human-edited content where feasible. Surface the trail in the AuditDrawer; hiding it wastes its trust value.

In compliance-heavy environments (regulated industries), time-stamped who/what/when/why trails with a named person approving every commit are typically required, and AI-influenced records may need the model/version and prompt captured too. Treat the specifics as directional, confirm the control mapping with the client's own compliance team before production claims, and plan production as a phased roadmap (validation, vendor qualification) separate from the demo. Use synthetic or anonymized data for demos; confirm the sensitive-data boundary before any cloud STT/LLM touches real records.

## Microphone Privacy

Voice recordings are personal data. Requirements:
- **Push-to-talk, never always-listening**, especially in shared/office environments.
- **Visible indicator** whenever the mic is active.
- **First-run disclosure**: what is processed (name the cloud service if browser STT streams there), what is kept, for how long, and how to delete it. Keep retention short.
- Prefer on-device or enterprise-controlled STT for real-data deployments in sensitive contexts; browser STT is a demo-grade choice.

## Accessibility (Parity by Construction)

Voice must be an addition, never the only path:
- Everything spoken also appears as synchronized on-screen text (the AnswerStrip). Everything voice can do is clickable and keyboard-operable (WCAG operability).
- Provide alternative access when speech is not recognized; support non-typical speech as far as the engine allows, and never gate any task on speaking.
- Spotlight and motion respect `prefers-reduced-motion`; overlays never trap focus; cards and chips are screen-reader compatible.
- Done right, multimodal is MORE accessible than either mode alone: hands-free opens the product to people a mouse excluded; the transcript opens it to people a speaker excluded. Test with diverse users.

## One Source of Truth (The Trust Keystone)

Restated here because it is the trust model's foundation: every spoken number is computed from the same data and predicate functions as the on-screen components, ideally by importing the same functions. The read-back can never disagree with the screen. The day the assistant says fourteen while the screen shows twelve, trust is gone for good. This is an architectural guarantee, not a QA item.

## Checklist

- [ ] Two-step gate on every consequential action; nothing auto-sends
- [ ] Pending proposals cleared/superseded correctly
- [ ] Audit entry per commit: user, originating utterance, intent JSON, draft, approval
- [ ] AuditDrawer surfaces the trail (and optional value counters)
- [ ] Push-to-talk + visible mic indicator + first-run disclosure + short retention
- [ ] Text parity, keyboard parity, no speech-gated tasks, reduced-motion respected
- [ ] Spoken numbers share code with on-screen numbers
- [ ] Demo uses synthetic data; production compliance mapped with the client's team
