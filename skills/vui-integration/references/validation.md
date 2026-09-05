# Validation, Testing, and Demo Hardening

## Before Code: Script and Theater

- **Sample dialogs first.** Write the happy path plus the top five error branches (ambiguous query, mishear of a domain term, partial match, "cancel that" mid-flow, no results) as literal scripts. Map every utterance to intents and slots. This is the spec for the parser and the read-back templates.
- **Wizard of Oz.** Put the existing prototype or app on screen; a hidden teammate plays the assistant, applying filters manually and reading responses aloud; a real user simply talks to "the system." Run 3-5 sessions. Users will phrase things nobody scripted, prompts that read fine will sound too long, and one afternoon will rewrite half the dialog. Debrief participants that responses were simulated. Success threshold worth using: users complete the task by voice faster than by clicking AND say they would trust it given the confirm step. If they do not trust spoken summaries, shift voice to input-only and keep all read-back on screen.

## Hero Utterances

Choose 4-8 hero utterances: the highest-value questions users currently answer by clicking. These get full choreography (spotlight, count-ups, action cards) and must work flawlessly; every other intent still parses, filters, and reads back with lighter treatment. Scripted-and-cinematic PLUS handles-the-unscripted beats everything-80%-polished.

Verify each hero end to end, including a simulate hook (`window.<assistant>.simulate("utterance")`) so flows are testable without a mic in CI and headless environments.

## Real-Microphone Testing (Non-Negotiable)

Parser tests prove the parser; they do not prove the STT layer. Before any stakeholder sees it:
- Speak every hero utterance ~10 times at demo pace, on the actual demo hardware, in a room like the venue.
- Record what the transcript ACTUALLY shows; domain terms will be mangled in unpredictable ways.
- Feed the real misheard forms into the fuzzy dictionary and re-test.
- Keep the unknown-intent logger visible during all testing; review it after every session. It is the roadmap.

## Demo Hardening

Live voice demos fail for environmental reasons (venue wifi, echo, locked-down networks). Prepare three layers:
1. **The live demo** (the ambition): focused Chrome tab, tested hardware, rehearsed pace.
2. **Wizard mode** (`?wizard=1`): keyboard-triggered hero flows, rehearsed until switching to it is invisible. The mark of a great voice demo is not that nothing goes wrong; it is that the audience cannot tell when it does.
3. **A recorded perfect run with audio** as the final fallback.

Write a presenter runbook: exact utterances, expected behavior per step, recovery lines for common mishears, and the wizard-mode switch procedure. If different scopes appear in the demo (a filtered count vs a global count), script the narration to acknowledge the scope shift so it reads as intentional.

## Metrics That Prove Value

- **Time-to-insight**: voice vs manual filtering for the same question. This is the headline ROI number; measure it honestly.
- **Intent match rate** and the top unknown intents (from the logger).
- **Recovery success**: after a mishear, does the user get back on track without touching the mouse?
- **Confirmation comprehension**: do users understand exactly what will commit? (Observe in WoZ and usability sessions.)
- If surfacing a time-saved badge in-product, keep the estimation model in one honest, adjustable constants file.

## Regression Guarantee

The host app must behave byte-identically for mouse/keyboard users after integration. Verify the existing filters, drilldowns, and views by hand after wiring the bridge. "Zero regressions" is a claim to earn, not assume.

## Checklist

- [ ] Dialog scripts (happy + 5 error branches) written before code
- [ ] 3-5 WoZ sessions run; dialog revised; trust threshold met
- [ ] 4-8 hero utterances fully choreographed and verified end to end
- [ ] Simulate hook for mic-free testing
- [ ] Real-mic testing done on demo hardware; mishears fed back into matching
- [ ] Wizard mode rehearsed; recorded backup exists; presenter runbook written
- [ ] Time-to-insight measured; unknown-intent log reviewed
- [ ] Mouse/keyboard behavior verified unchanged
