// ── SpotlightLayer — component 2 of 6 ────────────────────────────────────────
// Dims the page and draws a focus ring on the card(s) being spoken about. For a
// sequential briefing the ring glides card → card in sync with the sentence
// boundaries of the read-back (GSAP, power3.inOut, --motion-spotlight). Never
// traps focus: Esc or a click anywhere dismisses.
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useVoice } from "../engine/controller";

type R = { left: number; top: number; width: number; height: number };
const PAD = 6;
const rectOf = (key: string): R | null => {
  const el = document.querySelector(`[data-voice-kpi="${key}"]`) as HTMLElement | null;
  if (!el) return null;
  el.scrollIntoView({ block: "nearest", inline: "nearest" }); // the part being spoken about is on screen before the ring lands
  const r = el.getBoundingClientRect();
  return { left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 };
};

export function SpotlightLayer() {
  const { spotlight, sweep, clearSpotlight } = useVoice();
  const ref = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const first = useRef(true);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const targets = spotlight ? (spotlight.sequential ? [spotlight.targets[Math.min(sweep, spotlight.targets.length - 1)]] : spotlight.targets) : [];
  const key = targets.join("|");

  useEffect(() => {
    if (!spotlight || !ref.current || !targets.length) { setReady(false); first.current = true; return; }
    const rects = targets.map(rectOf).filter(Boolean) as R[];
    if (!rects.length) { setReady(false); return; }
    // union box across simultaneous targets
    const left = Math.min(...rects.map((r) => r.left)), top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.left + r.width)), bottom = Math.max(...rects.map((r) => r.top + r.height));
    const to = { left, top, width: right - left, height: bottom - top };
    const el = ref.current;
    if (first.current) { first.current = false; gsap.fromTo(el, { ...to, opacity: 0, scale: 1.06 }, { ...to, opacity: 1, scale: 1, duration: reduce ? 0 : 0.42, ease: "power3.out", transformOrigin: "center" }); }
    else gsap.to(el, { ...to, duration: reduce ? 0 : 0.55, ease: "power3.inOut" });
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, !!spotlight]);

  if (!spotlight) return null;
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 50 }} onClick={clearSpotlight}>
      <div ref={ref} style={{ position: "fixed", left: 0, top: 0, width: 0, height: 0, borderRadius: 10, boxShadow: "0 0 0 9999px var(--voice-spotlight-dim)", border: "2px solid var(--voice-spotlight-ring)", pointerEvents: "none", opacity: ready ? 1 : 0 }} />
    </div>
  );
}
