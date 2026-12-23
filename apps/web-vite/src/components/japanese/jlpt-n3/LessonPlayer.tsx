
import { useCallback } from "react";
import { Link } from "react-router-dom";
import { fetchCourse, fetchLesson } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { AccessMedia, DownloadButton } from "@/components/MediaAccess";
import { Loading, Problem } from "@/components/PageFrame";
import VideoPlayer from "@/components/video/VideoJsPlayer";

type Props = { level: string; courseSlug: string; lessonId: number };

export default function LessonPlayer({ level, courseSlug, lessonId }: Props) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [lesson, course] = await Promise.all([fetchLesson(level, courseSlug, lessonId, signal), fetchCourse(level, courseSlug, signal)]);
    return { lesson, lessons: course.sections.flatMap((section) => section.lessons) };
  }, [level, courseSlug, lessonId]);
  const { value, error } = useLoad(load);
  const base = `/japanese/nihongo-mori/jlpt-${level.toLowerCase()}/${encodeURIComponent(courseSlug)}`;

  if (error) return <div className="px-4"><Problem error={error} /></div>;
  if (!value) return <div className="px-4"><Loading>Loading lesson…</Loading></div>;

  const { lesson, lessons } = value;
  const index = lessons.findIndex((row) => row.resourceCode === lesson.resourceCode);
  const previous = lessons[index - 1];
  const next = index >= 0 ? lessons[index + 1] : undefined;

  return <div className="mx-auto max-w-5xl space-y-4 px-4 pb-8">
    <Link className="text-sm text-[#C8A45D]" to={base}>← Back to {lesson.courseTitle}</Link>
    <div>
      <h1 className="text-xl font-bold text-white">{lesson.numberStr} {lesson.title}</h1>
      <p className="text-sm text-white/70">{lesson.sectionTitle}</p>
    </div>
    {lesson.hasVideo && lesson.isPublished ?
      <AccessMedia code={lesson.resourceCode} operation="watch">
        {(url) => <>
          <VideoPlayer src={url} title={lesson.title} />
          <DownloadButton code={lesson.resourceCode} type="video" available={lesson.downloadAvailable} />
        </>}
      </AccessMedia> : <p className="nl-panel text-white/70">No authorized video is available for this lesson.</p>}
    <nav aria-label="Lesson navigation" className="flex flex-wrap gap-3">
      {previous && <Link className="nl-button" to={base + "/lesson/" + previous.lessonId}>Previous lesson</Link>}
      {next && <Link className="nl-button" to={base + "/lesson/" + next.lessonId}>Next lesson</Link>}
    </nav>
  </div>;
}
