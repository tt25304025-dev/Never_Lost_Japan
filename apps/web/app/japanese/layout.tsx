import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Japanese Lessons — NeverLost Japan",
  description:
    "Learn Japanese from trusted creators. JLPT N5-N1 preparation, SSW Japanese, daily Japanese, and exam preparation from top YouTube teachers.",
  keywords: [
    "Japanese lessons",
    "JLPT",
    "learn Japanese",
    "Japanese teacher",
    "Nihongo Mori",
    "SSW Japanese",
    "IT Passport Japanese",
    "NeverLost Japan",
  ],
};

export default function JapaneseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
