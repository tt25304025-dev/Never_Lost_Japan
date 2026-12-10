import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JLPT N1 Chapter | Nihongo Mori — NeverLost Japan",
  description: "Learn Japanese from basic to advanced with simple and clear explanations.",
};

export default function ChapterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
