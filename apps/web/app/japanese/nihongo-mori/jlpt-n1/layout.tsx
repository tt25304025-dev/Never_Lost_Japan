import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JLPT N1 | Nihongo Mori — NeverLost Japan",
  description: "Complete JLPT N1 lessons including grammar, kanji, vocabulary, reading and listening by Yuka Sensei.",
};

export default function JLPTN1Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
