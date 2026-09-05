// ── Transcript normalization ─────────────────────────────────────────────────
// Speech-to-text is messy. Everything the parser sees passes through here first:
// casing, punctuation, spelled-out numbers, and the domain mishears we actually
// hit ("dee see two" → "dc-02", "past do" → "past due").

const DIGIT: Record<string, string> = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };

const FIXES: Array<[RegExp, string]> = [
  [/\b(hey|hi|ok|okay),?\s+sage\b/g, "sage"],
  [/\bd\.?\s*c\.?\b/g, "dc"],
  [/\bdee\s+see\b/g, "dc"],
  [/\bdistribution cent(er|re)\b/g, "dc"],
  [/\bpast\s+do\b/g, "past due"],
  [/\bpassed\s+due\b/g, "past due"],
  [/\bover\s*due\b/g, "past due"],
  [/\bon\s+time\b/g, "on-time"],
  [/\bback\s+orders?\b/g, "backorder"],
  [/\bblue\s*bird\b/g, "bluebird"],
  [/\bnorth\s*wind\b/g, "northwind"],
  [/\bridge\s*line\b/g, "ridgeline"],
  [/\bharbou?r\b/g, "harbor"],
  [/\bwarehouses?\b/g, "warehouse"],
  [/\border number\b/g, "order"],
  [/\bar\s*o\b/g, "ro"], // "R O 48120" → "ro 48120"
  [/\br\s+o\b/g, "ro"],
];

export function normalize(raw: string): string {
  let s = (raw || "").toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"()\[\]{}]/g, " ").replace(/\s+/g, " ").trim();
  s = s.replace(/^sage\b[,]?\s*/, ""); // vocative is optional
  for (const [re, rep] of FIXES) s = s.replace(re, rep);
  // spelled digits → numerals, then "dc 2" / "dc 02" / "dc two" → "dc-02"
  s = s.split(" ").map((t) => DIGIT[t] ?? t).join(" ");
  s = s.replace(/\b\d(?:\s+\d)+\b/g, (m) => m.replace(/\s+/g, "")); // "4 8 1 2 0" → "48120"
  s = s.replace(/\bdc[\s-]*0?([1-9])\b/g, (_, d) => `dc-0${d}`);
  s = s.replace(/\blocation[\s-]*0?([1-9])\b/g, (_, d) => `dc-0${d}`);
  s = s.replace(/\bro[\s-]*(\d{5})\b/g, (_, n) => `ro-${n}`);
  return s.replace(/\s+/g, " ").trim();
}
