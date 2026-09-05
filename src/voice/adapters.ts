// ── Speech adapters (thin, swappable) ────────────────────────────────────────
// Everything above talks to these two interfaces, never to browser APIs, so a
// hosted STT/TTS or an LLM parser can replace them without touching the layer.

export interface RecognizerHandlers {
  onStart: () => void;
  onPartial: (t: string) => void;
  onFinal: (t: string) => void;
  onError: (e: string) => void;
  onEnd: () => void;
  onLevel?: (level: number) => void;
}
export interface Recognizer { supported: boolean; active: boolean; start(h: RecognizerHandlers): void; stop(): void; }
export interface Synthesizer {
  supported: boolean;
  speak(text: string, o?: { onStart?: () => void; onBoundary?: (charIndex: number) => void; onEnd?: () => void }): void;
  cancel(): void;
  speaking(): boolean;
}

const Ctor = () => (typeof window === "undefined" ? null : (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition || null);

export class WebRecognizer implements Recognizer {
  supported = !!Ctor();
  active = false;
  private rec: any = null;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private raf: number | null = null;

  start(h: RecognizerHandlers) {
    const C = Ctor();
    if (!C || this.active) return;
    const rec = new C();
    rec.lang = "en-US"; rec.continuous = false; rec.interimResults = true;
    rec.onstart = () => { this.active = true; h.onStart(); };
    rec.onresult = (e: any) => {
      let interim = "", final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (final += e.results[i][0].transcript) : (interim += e.results[i][0].transcript));
      if (interim) h.onPartial(interim);
      if (final) h.onFinal(final.trim());
    };
    rec.onerror = (e: any) => h.onError(e?.error || "error");
    rec.onend = () => { this.active = false; this.teardown(); h.onEnd(); };
    this.rec = rec;
    try { rec.start(); if (h.onLevel) this.meter(h.onLevel); } catch { /* double-start */ }
  }
  stop() { try { this.rec?.stop(); } catch { /* noop */ } this.teardown(); }

  private async meter(onLevel: (l: number) => void) {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.ctx = new ((window as any).AudioContext || (window as any).webkitAudioContext)();
      const an = this.ctx!.createAnalyser(); an.fftSize = 512;
      this.ctx!.createMediaStreamSource(this.stream).connect(an);
      const buf = new Uint8Array(an.frequencyBinCount);
      const tick = () => { an.getByteTimeDomainData(buf); let s = 0; for (const v of buf) { const x = (v - 128) / 128; s += x * x; } onLevel(Math.min(1, Math.sqrt(s / buf.length) * 2.5)); this.raf = requestAnimationFrame(tick); };
      tick();
    } catch { /* metering is best-effort */ }
  }
  private teardown() {
    if (this.raf != null) cancelAnimationFrame(this.raf); this.raf = null;
    try { this.stream?.getTracks().forEach((t) => t.stop()); } catch { /* noop */ } this.stream = null;
    try { this.ctx?.close(); } catch { /* noop */ } this.ctx = null;
  }
}

const PREFERRED = ["Google US English", "Samantha", "Microsoft Aria Online (Natural) - English (United States)"];
export class WebSynthesizer implements Synthesizer {
  private synth = typeof window !== "undefined" ? window.speechSynthesis : null;
  supported = !!this.synth && typeof SpeechSynthesisUtterance !== "undefined";
  private voice(): SpeechSynthesisVoice | null {
    const vs = this.synth?.getVoices().filter((v) => v.lang.startsWith("en")) ?? [];
    for (const n of PREFERRED) { const hit = vs.find((v) => v.name === n); if (hit) return hit; }
    return vs.find((v) => v.lang === "en-US") || vs[0] || null;
  }
  speak(text: string, o: { onStart?: () => void; onBoundary?: (i: number) => void; onEnd?: () => void } = {}) {
    if (!this.synth) return o.onEnd?.();
    this.synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = this.voice(); if (v) u.voice = v;
    u.rate = 1.03;
    u.onstart = () => o.onStart?.();
    u.onboundary = (e) => o.onBoundary?.(e.charIndex ?? 0);
    u.onend = () => o.onEnd?.();
    u.onerror = () => o.onEnd?.();
    this.synth.speak(u);
  }
  cancel() { try { this.synth?.cancel(); } catch { /* noop */ } }
  speaking() { return !!this.synth?.speaking; }
}
