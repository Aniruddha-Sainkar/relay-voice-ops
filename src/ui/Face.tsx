// ── A person's picture, with the first letter as the fallback ────────────────
import { useState } from "react";

const src = (name: string) => `${import.meta.env.BASE_URL}people/${name.toLowerCase()}.jpg`;

export function Face({ name, size = 26 }: { name: string; size?: number }) {
  const [missing, setMissing] = useState(false);
  if (missing) return <span className="face face-letter" style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.46)) }} aria-hidden>{name.slice(0, 1)}</span>;
  return <img className="face" src={src(name)} alt="" width={size} height={size} onError={() => setMissing(true)} />;
}
