import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Nihongo Mori — Japanese Lessons | NeverLost Japan",
  description:
    "Learn Japanese from basic to advanced with Nihongo Mori. JLPT N5-N1 preparation, Japanese conversation, culture lessons with 320+ videos and 45 PDF resources.",
  keywords: [
    "Nihongo Mori",
    "Japanese lessons",
    "JLPT N1",
    "JLPT N2",
    "JLPT N3",
    "JLPT N4",
    "JLPT N5",
    "learn Japanese",
    "Japanese grammar",
    "NeverLost Japan",
  ],
};

export default function NihongoMoriLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
