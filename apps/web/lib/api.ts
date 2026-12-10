const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function apiFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export type JlptCourse = {
  slug: string;
  title: string;
  lessonCount: number;
  videoCount: number;
  image: string;
};

export type JlptLevelResponse = {
  level: string;
  courses: JlptCourse[];
};

export type CourseLesson = {
  lessonId: number;
  numberStr: string;
  title: string;
  displayTitle: string;
  hasVideo: boolean;
  sortOrder: number;
};

export type CourseSection = {
  id: string;
  title: string;
  lessons: CourseLesson[];
};

export type CourseResponse = {
  level: string;
  courseSlug: string;
  courseTitle: string;
  sections: CourseSection[];
};

export type LessonResponse = {
  level: string;
  courseSlug: string;
  courseTitle: string;
  lessonId: number;
  title: string;
  numberStr: string;
  sectionId: string;
  sectionTitle: string;
  hasVideo: boolean;
  videoUrl: string | null;
};

export function fetchJlptLevel(level: string) {
  return apiFetch<JlptLevelResponse>(`/api/jlpt/${level}`);
}

export function fetchCourse(level: string, courseSlug: string) {
  return apiFetch<CourseResponse>(`/api/course/${level}/${courseSlug}`);
}

export function fetchLesson(level: string, courseSlug: string, lessonId: number) {
  return apiFetch<LessonResponse>(`/api/lesson/${level}/${courseSlug}/${lessonId}`);
}
