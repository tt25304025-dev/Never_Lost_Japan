"use client";

import { useEffect, useState } from "react";
import CourseHero from "@/components/japanese/jlpt-n1/CourseHero";
import { fetchJlptLevel } from "@/lib/api";

export default function CourseHeroN3() {
  const [videoCount, setVideoCount] = useState<number | undefined>();

  useEffect(() => {
    fetchJlptLevel("N3").then((data) => {
      const total = data.courses.reduce((sum, c) => sum + (c.videoCount ?? 0), 0);
      setVideoCount(total);
    });
  }, []);

  return (
    <CourseHero
      level="N3"
      subtitle="Intermediate Level"
      thumbnail="/images/japanese/nihongo-mori/jlpt-n3.png"
      videoCount={videoCount}
    />
  );
}
