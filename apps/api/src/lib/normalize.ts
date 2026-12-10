/** Unicode / width / case normalization for search. */

const FULLWIDTH_OFFSET = 0xfee0;

export function toHalfWidth(input: string): string {
  let out = "";
  for (const ch of input) {
    const code = ch.codePointAt(0)!;
    if (code === 0x3000) {
      out += " ";
    } else if (code >= 0xff01 && code <= 0xff5e) {
      out += String.fromCodePoint(code - FULLWIDTH_OFFSET);
    } else {
      out += ch;
    }
  }
  return out;
}

export function normalizeSearchText(input: string): string {
  return toHalfWidth(input)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function compactNormalized(input: string): string {
  return normalizeSearchText(input).replace(/\s+/g, "");
}

export function buildNormalizedTerms(parts: Array<string | null | undefined>): string[] {
  const terms = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    const n = normalizeSearchText(part);
    const c = compactNormalized(part);
    if (n) terms.add(n);
    if (c) terms.add(c);
  }
  return [...terms];
}

export function tokyoDateString(date = new Date(), timeZone = "Asia/Tokyo"): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
