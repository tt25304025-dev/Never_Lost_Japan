import type { ResourceSummary } from "./api";

export type LevelKey = "N1" | "N2" | "N3" | "N4" | "N5" | "other";

export const LEVEL_TILES: Array<{
  key: LevelKey;
  title: string;
  subtitle: string;
  image: string;
}> = [
  {
    key: "N1",
    title: "N1",
    subtitle: "Advanced",
    image: "/images/japanese/nihongo-mori/jlpt-n1.png",
  },
  {
    key: "N2",
    title: "N2",
    subtitle: "Upper Intermediate",
    image: "/images/japanese/nihongo-mori/jlpt-n2.png",
  },
  {
    key: "N3",
    title: "N3",
    subtitle: "Intermediate",
    image: "/images/japanese/nihongo-mori/jlpt-n3.png",
  },
  {
    key: "N4",
    title: "N4",
    subtitle: "Elementary",
    image: "/images/japanese/nihongo-mori/jlpt-n4.png",
  },
  {
    key: "N5",
    title: "N5",
    subtitle: "Beginner",
    image: "/images/japanese/nihongo-mori/jlpt-n5.png",
  },
  {
    key: "other",
    title: "Other",
    subtitle: "Resources",
    image: "/images/japanese/nihongo-mori/culture.png",
  },
];

export function levelLabel(level: string | null | undefined): string {
  if (!level || level === "other") return "Other Resources";
  return level.toUpperCase();
}

export function normalizeLevelParam(raw: string | null): LevelKey | null {
  if (!raw) return null;
  const upper = raw.toUpperCase();
  if (upper === "N1" || upper === "N2" || upper === "N3" || upper === "N4" || upper === "N5") {
    return upper;
  }
  if (raw.toLowerCase() === "other") return "other";
  return null;
}

export function resourceThumbnail(r: ResourceSummary): string {
  const lvl = r.jlpt_level?.toUpperCase();
  if (lvl === "N1") return "/images/japanese/nihongo-mori/jlpt-n1.png";
  if (lvl === "N2") return "/images/japanese/nihongo-mori/jlpt-n2.png";
  if (lvl === "N3") return "/images/japanese/nihongo-mori/jlpt-n3.png";
  if (lvl === "N4") return "/images/japanese/nihongo-mori/jlpt-n4.png";
  if (lvl === "N5") return "/images/japanese/nihongo-mori/jlpt-n5.png";
  if (r.resource_type === "pdf") return "/images/japanese/lesson-kanji-starter.png";
  return "/images/japanese/nihongo-mori/culture.png";
}

export function collectionImage(slug: string): string {
  const s = slug.toLowerCase();
  if (s.includes("dp")) return "/images/japanese/teacher-dp-education.png";
  if (s.includes("sama")) return "/images/japanese/teacher-sama-sensei.png";
  if (s.includes("imehsa")) return "/images/japanese/teacher-imehsa-sensei.png";
  if (s.includes("kanji")) return "/images/japanese/lesson-kanji-starter.png";
  if (s.includes("grammar")) return "/images/japanese/lesson-n5-grammar.png";
  if (s.includes("vocab")) return "/images/japanese/lesson-daily-phrases.png";
  return "/images/japanese/teacher-nihongo-mori.png";
}

export function subjectJapaneseLabel(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("grammar") || lower.includes("bunpou")) return "文法";
  if (lower.includes("kanji")) return "漢字";
  if (lower.includes("vocab") || lower.includes("goi") || lower.includes("word")) return "語彙";
  if (lower.includes("listen") || lower.includes("choukai")) return "聴解";
  if (lower.includes("read") || lower.includes("dokkai")) return "読解";
  if (lower.includes("test") || lower.includes("exam")) return "試験";
  return "";
}

export function resourceDetailPath(r: ResourceSummary): string {
  return r.resource_type === "pdf"
    ? `/pdf/${encodeURIComponent(r.public_resource_code)}`
    : `/videos/${encodeURIComponent(r.public_resource_code)}`;
}
