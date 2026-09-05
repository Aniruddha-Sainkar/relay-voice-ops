# Conversation and Motion Design

The non-visual decisions of a voice layer are design tokens in every meaningful sense: centralized, versioned, inherited by every surface. Keep ALL of the following in one constants module. Scattering them as string literals across features is the conversational equivalent of hex codes hardcoded in forty files.

## Read-Back Writing Rules

Apply to every generated response string:

- **One breath per sentence, 2-3 sentences max.** Everything the assistant says should fit in one spoken breath (the "one-breath test").
- **Lead with the number, then the exception, then stop.** "Fourteen past due. Three blocked on documents." Not a preamble, not a recap.
- **Never enumerate rows aloud.** Counts and named entities only; the screen shows the rows. Reading a table aloud is the cardinal sin of multimodal design.
- **End consequential proposals with a yes/no question.** "...Draft an email about those three?"
- **Summaries confirm understanding; the screen is where the user verifies.** The read-back and the visible result arrive together.
- Template pattern: `"{count} {noun} {condition}. {exception_count} {exception}."` with slots filled from the same predicates the UI uses.

## Persona

Define one persona, write it down, and never deviate per-feature:

- A calm, precise operations analyst. Terse, confident.
- **Zero chit-chat**: no "Sure!", no "Great question", no apologies, no filler, no fake cheer.
- Uses the user's domain language (their terms for statuses, categories, roles), not the system's internal names.
- Never promises functionality the system does not have.

## Confirmation Phrasings

Standardize the forms:
- **Implicit** (high confidence, non-consequential): state the result. "Filtered to fourteen active orders."
- **Explicit either-or** (mid confidence): "Did you mean DC-02 or DC-03?" Two concrete options resolve faster than open questions.
- **Consequential proposal**: read back the EXACT action with recipient/payload summary, as a question. "Flag order 4471 as at-risk and draft an email to its owner?"
- **Progress phrase** for any operation over ~2 seconds: "Looking through your orders, one moment."

## Error Recovery Lines

Repair, never dead-end:
- Ambiguous: offer the two nearest interpretations as an either-or.
- Low confidence: show the transcript on screen and ask, do not guess. "I heard '{transcript}'. Want me to run that, or try again?"
- No results: state it and offer the nearest broader query. "No past-due items for that product. Want all past-due items instead?"
- Out of scope (`unknown` intent): name one or two things it CAN do, and remind that the screen still works. Never a bare "I didn't understand."

## Motion Tokens

In a multimodal interface animation is half the answer, not decoration. Working values from the shipped reference implementation; keep them as named constants:

| Token | Value | Purpose |
|---|---|---|
| `transition` | 200-400ms, ease-out | Voice-driven UI transitions (chips, cards, filters applying) |
| `countUp` | spring | Numbers roll up like a scoreboard when KPIs change |
| `spotlightDwell` | timed to spoken segment (~1-1.5s default) | Ring advances with the speech |
| `bargeInGuard` | ~250ms sustained speech | User speech interrupts TTS, but a cough does not |
| `chartTransition` | animate values, never hard-swap | Charts morph between filtered states |

Always respect `prefers-reduced-motion`: replace movement with opacity/emphasis changes; never drop the information the motion carried. Standardize these and extending choreography to a new chart or card becomes configuration, not new code.

## Barge-In

Let the user interrupt the read-back the moment they have heard enough. Requirements: stop TTS immediately on qualifying speech; the ~250ms sustained-speech guard prevents false interrupts from coughs and background chatter; in push-to-talk designs, pressing the talk key during TTS is also a barge-in.

## Checklist

- [ ] All templates, persona rules, phrasings, recovery lines, thresholds, motion values in ONE module
- [ ] Every response passes the one-breath test; no row enumeration anywhere
- [ ] Persona has zero filler and speaks the user's domain language
- [ ] Explicit either-or used for mid-confidence; transcript shown when lost
- [ ] Progress phrase wired for slow operations
- [ ] Barge-in with guard implemented; reduced-motion respected
