# Speech I/O and Architecture

## Adapter Interfaces: The One Architectural Rule

STT, TTS, and intent parsing each sit behind a thin interface so engines can be swapped without touching the experience:

```ts
interface SttAdapter {
  start(onPartial: (text: string) => void, onFinal: (text: string) => void): void;
  stop(): void;
  readonly available: boolean;
}
interface TtsAdapter {
  speak(text: string, opts?: { onBoundary?: (charIndex: number) => void; onEnd?: () => void }): void;
  cancel(): void;        // required for barge-in
}
interface IntentParser {
  parse(utterance: string): { intent: VoiceIntent; confidence: number };
}
```

Ship v1 with browser engines + a deterministic parser; upgrade later to a realtime voice API + LLM parser by swapping adapters. Document the swap in a short architecture note.

## Web Speech API (v1 default): Capabilities and Gotchas

- **Recognition**: `webkitSpeechRecognition` works reliably in Chrome/Edge desktop. It is NOT baseline across browsers; Safari/Firefox support is partial or off by default. Detect support and fall back gracefully ("voice unavailable, use the filters") while the GUI stays fully functional.
- In Chrome, **audio is sent to a cloud service** for recognition; it does not work offline. Disclose this (see trust reference) and know it before promising anything to a privacy-sensitive audience.
- Set `interimResults = true` for the live transcript; use the final result for parsing.
- **Synthesis** (`speechSynthesis`) is the reliable, offline-capable half. Pick the best available natural voice (prefer a Google/neural voice when present) and expose a small voice picker. Use `onboundary` events, where supported, to drive spotlight sync; fall back to timed segments.
- Animations pause in hidden/background tabs; demo in a focused tab.

## Realtime Voice APIs (v2 path)

Realtime APIs (e.g., OpenAI Realtime) collapse STT + reasoning + TTS into one low-latency (~300-800ms) stream with native function calling and built-in barge-in. Map function calls directly to the intent schema (utterance -> function call with filter args -> app applies -> spoken read-back). Chained pipelines (Whisper -> LLM -> ElevenLabs/TTS) trade latency for control and model choice. If perceived latency exceeds ~1 second, users disengage; prefer the single-model realtime path in that case. Verify current provider capabilities, pricing, and data-handling terms at build time; this landscape moves fast.

## The Voice Controller State Machine

One controller owns the loop; components render its state:

```
idle -> (push-to-talk) -> listening -> (final transcript) -> processing
     -> parse -> route by confidence tier
        high: apply via bridge -> speaking (read-back) -> [proposal? -> confirming] -> idle
        mid:  speaking (either-or question) -> listening
        low:  show transcript, re-prompt -> listening
Any state: barge-in (sustained speech ~250ms or talk-key press) -> cancel TTS -> listening
confirming: "confirm" -> preview modal -> second confirm -> commit + audit entry -> idle
            "cancel"/"edit" -> respective path
```

Rules: the controller calls the host app's registered setters (never its own state copy); read-back strings are built from the same metric functions the UI uses; a stale pending action must be cleared whenever a new query arrives (a real shipped bug: pending email leaked across queries and a later "confirm" fired the wrong action). Log the ORIGINATING query in the audit entry, not the confirmation utterance (also a real shipped bug).

## Wizard Mode

Build a hidden `?wizard=1` mode where keyboard shortcuts trigger the hero flows manually (filters apply, read-back plays or is skipped, cards appear). This is Wizard-of-Oz testing infrastructure AND live-demo insurance when venue audio fails. It costs an afternoon and has saved many demos.

## Performance and Environment Notes

- Push-to-talk avoids hot-word costs and open-office privacy concerns entirely.
- Feed the mic through an analyser node for the listening waveform; it is cheap and sells the "it hears me" feeling.
- Echo cancellation matters once TTS and mic are open together (barge-in); use `echoCancellation: true` constraints.
- Test on the actual demo hardware and network; cloud STT quality varies with mic and noise floor.

## Checklist

- [ ] SttAdapter / TtsAdapter / IntentParser interfaces; engines swappable
- [ ] Browser support detected; graceful no-voice fallback; GUI fully functional without voice
- [ ] Live transcript from interim results; boundary-or-timed spotlight sync
- [ ] Controller state machine with confidence routing and barge-in
- [ ] Pending-action cleared on new query; audit logs originating query
- [ ] `?wizard=1` mode implemented
- [ ] Cloud-processing disclosure wired (see trust reference)
