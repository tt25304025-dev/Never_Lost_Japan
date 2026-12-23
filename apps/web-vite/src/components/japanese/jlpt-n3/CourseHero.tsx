import { useEffect, useState } from "react";
import CourseHero from "@/components/japanese/jlpt-n1/CourseHero";
import { fetchJlptLevel } from "@/lib/api";

export default function CourseHeroN3() {
  const [videoCount, setVideoCount] = useState<number | undefined>();

  useEffect(() => {
    const controller = new AbortController();
    fetchJlptLevel("N3", controller.signal).then((data) => {
      const total = data.courses.reduce((sum, c) => sum + (c.videoCount ?? 0), 0);
      if (!controller.signal.aborted) setVideoCount(total);
    }).catch(() => {});
    return () => controller.abort();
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
