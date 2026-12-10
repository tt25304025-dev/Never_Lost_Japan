import { authFetch } from "@/lib/auth";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
  });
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

export type ResourceSummary = {
  public_resource_code: string;
  english_title: string | null;
  japanese_title: string | null;
  resource_type: string;
  jlpt_level: string | null;
  category: string | null;
};

export function resourceTitle(r: ResourceSummary) {
  return r.english_title || r.japanese_title || r.public_resource_code;
}

export type Paginated<T> = {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
};

export type AdminStatistics = {
  totalUsers: number;
  dailyActiveUsers: number;
  authorizedVideoOpensToday: number;
  authorizedVideoOpensTotal: number;
  resources: {
    total: number;
    published: number;
    videos: number;
    pdfs: number;
  };
};

/** Legacy Express-compatible catalogue endpoints */
export function fetchJlptLevel(level: string) {
  return apiFetch<JlptLevelResponse>(`/api/jlpt/${level}`);
}

export function fetchCourse(level: string, courseSlug: string) {
  return apiFetch<CourseResponse>(`/api/course/${level}/${courseSlug}`);
}

export function fetchLesson(level: string, courseSlug: string, lessonId: number) {
  return apiFetch<LessonResponse>(`/api/lesson/${level}/${courseSlug}/${lessonId}`);
}

/** v1 API helpers (same-origin `/api/v1`) */
export function fetchSearch(q: string, page = 1, pageSize = 20) {
  const params = new URLSearchParams({
    q,
    page: String(page),
    pageSize: String(pageSize),
  });
  return apiFetch<Paginated<ResourceSummary>>(`/api/v1/search?${params}`);
}

export function fetchPdfLibrary(page = 1, pageSize = 24) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  return apiFetch<Paginated<ResourceSummary>>(`/api/v1/pdfs?${params}`);
}

export function fetchAdminStatistics() {
  return authFetch("/api/v1/admin/statistics").then(async (res) => {
    if (!res.ok) throw new Error(`Admin stats failed: ${res.status}`);
    return res.json() as Promise<AdminStatistics>;
  });
}