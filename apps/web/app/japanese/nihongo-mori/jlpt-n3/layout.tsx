import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JLPT N3 | Nihongo Mori — NeverLost Japan",
  description: "JLPT N3 video lessons",
};

export default function JLPTN3Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
