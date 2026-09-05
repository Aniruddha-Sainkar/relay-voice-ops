// ── Count-up on a spring — numbers animate on any filter change, voice or mouse
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export function AnimatedNumber({ value, suffix = "", decimals = 0, className, style }: { value: number; suffix?: string; decimals?: number; className?: string; style?: React.CSSProperties }) {
  const [shown, setShown] = useState(value);
  const prev = useRef(value);
  useEffect(() => {
    if (prev.current === value) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const o = { v: prev.current };
    const tw = gsap.to(o, { v: value, duration: reduce ? 0 : 0.6, ease: "power3.out", onUpdate: () => setShown(o.v) });
    prev.current = value;
    return () => { tw.kill(); };
  }, [value]);
  return <span className={className} style={style}>{decimals ? shown.toFixed(decimals) : Math.round(shown)}{suffix}</span>;
}
