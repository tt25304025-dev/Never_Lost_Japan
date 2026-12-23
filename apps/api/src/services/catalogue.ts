import { AppError } from "../lib/errors";
import {
  getStore,
  publicResourceView,
  syntheticDownloadAvailable,
  recordAudit,
  searchPublished,
} from "../repositories/memory-store";
import type { ResourceRecord } from "../types";

const COURSE_IMAGES: Record<string, string> = {
  kanji: "/images/courses/kanji.png",
  vocabulary: "/images/courses/vocabulary.png",
  grammar: "/images/courses/grammar.png",
  reading: "/images/courses/reading.png",
  listening: "/images/courses/listening.png",
  test: "/images/courses/test.png",
  finaltest_N1: "/images/courses/test.png",
  finaltest_N2: "/images/courses/test.png",
  finaltest_N3: "/images/courses/test.png",
  demo: "/images/courses/grammar.png",
};

function videoResources(resources: ResourceRecord[], level?: string, onlyPublished?: boolean): ResourceRecord[] {
  return resources.filter((r) => {
    if (r.resource_type !== "video") return false;
    if (onlyPublished && !r.is_published) return false;
    if (level && r.jlpt_level !== level.toUpperCase()) return false;
    return true;
  });
}

function sortLessons(a: ResourceRecord, b: ResourceRecord) {
  const ao = a.teaching_order?.lesson_order ?? a.source_lesson?.lesson_order ?? 0;
  const bo = b.teaching_order?.lesson_order ?? b.source_lesson?.lesson_order ?? 0;
  if (ao !== bo) return ao - bo;
  const aid = a.source_lesson?.source_lesson_id ?? 0;
  const bid = b.source_lesson?.source_lesson_id ?? 0;
  return aid - bid;
}

export function listLevels(exposeUnpublishedMetadata: boolean, resources = getStore().resources) {
  const levels = ["N1", "N2", "N3"] as const;
  return levels.map((level) => {
    const courses = listJlptLevel(level, exposeUnpublishedMetadata, resources, true);
    return {
      level,
      courseCount: courses.courses.length,
      lessonCount: courses.courses.reduce((n, c) => n + c.lessonCount, 0),
      videoCount: courses.courses.reduce((n, c) => n + c.videoCount, 0),
    };
  });
}

/** Express-compatible JLPT level response. */
export function listJlptLevel(level: string, exposeUnpublishedMetadata: boolean, resources = getStore().resources, allowEmpty = false) {
  const L = level.toUpperCase();
  const rows = videoResources(resources, L, !exposeUnpublishedMetadata);
  const byCourse = new Map<string, ResourceRecord[]>();
  for (const r of rows) {
    const slug = r.course?.slug || r.source_lesson?.course_slug;
    if (!slug) continue;
    const list = byCourse.get(slug) || [];
    list.push(r);
    byCourse.set(slug, list);
  }
  const courses = [...byCourse.entries()]
    .map(([slug, lessons]) => {
      lessons.sort(sortLessons);
      const title =
        lessons[0]?.course?.title ||
        lessons[0]?.source_lesson?.course_title ||
        slug;
      const courseOrder =
        lessons[0]?.teaching_order?.course_order ??
        lessons[0]?.source_lesson?.course_order ??
        999;
      return {
        slug,
        title: title || slug,
        lessonCount: lessons.length,
        videoCount: lessons.length,
        image: COURSE_IMAGES[slug] || "/images/courses/grammar.png",
        courseOrder,
      };
    })
    .sort((a, b) => a.courseOrder - b.courseOrder)
    .map(({ courseOrder: _c, ...rest }) => rest);

  if (!courses.length && !allowEmpty) {
    throw new AppError("NOT_FOUND", `No courses for level ${L}`, 404);
  }
  return { level: L, courses };
}

export function getCourse(
  level: string,
  courseSlug: string,
  exposeUnpublishedMetadata: boolean,
  resources = getStore().resources,
) {
  const L = level.toUpperCase();
  const rows = videoResources(resources, L, !exposeUnpublishedMetadata).filter((r) => {
    const slug = r.course?.slug || r.source_lesson?.course_slug;
    return slug === courseSlug;
  });
  if (!rows.length) {
    throw new AppError("NOT_FOUND", "Course not found", 404);
  }
  rows.sort(sortLessons);
  const courseTitle =
    rows[0].course?.title || rows[0].source_lesson?.course_title || courseSlug;

  const sectionMap = new Map<string, ResourceRecord[]>();
  for (const r of rows) {
    const sid = r.section?.id || r.source_lesson?.section_id || "1";
    const list = sectionMap.get(sid) || [];
    list.push(r);
    sectionMap.set(sid, list);
  }

  const sections = [...sectionMap.entries()]
    .map(([id, lessons]) => {
      lessons.sort(sortLessons);
      const title =
        lessons[0].section?.title ||
        lessons[0].source_lesson?.section_title ||
        id;
      const sectionOrder =
        lessons[0].teaching_order?.section_order ??
        lessons[0].source_lesson?.section_order ??
        (Number(id) || 0);
      return {
        id,
        title: title || id,
        sectionOrder,
        lessons: lessons.map((l) => ({
          lessonId: l.source_lesson?.source_lesson_id ?? 0,
          numberStr:
            l.source_lesson?.number_str ||
            String(l.source_lesson?.source_lesson_id ?? ""),
          title: l.japanese_title || l.english_title || l.public_resource_code,
          displayTitle: l.japanese_title || l.english_title || l.public_resource_code,
          hasVideo: true,
          sortOrder:
            l.teaching_order?.lesson_order ??
            l.source_lesson?.lesson_order ??
            0,
          resourceCode: l.public_resource_code,
        })),
      };
    })
    .sort((a, b) => {
      if (a.id === "intro") return -1;
      if (b.id === "intro") return 1;
      return a.sectionOrder - b.sectionOrder;
    })
    .map(({ sectionOrder: _s, ...rest }) => rest);

  return {
    level: L,
    courseSlug,
    courseTitle,
    sections,
  };
}

export function getLesson(
  level: string,
  courseSlug: string,
  lessonId: number,
  exposeUnpublishedMetadata: boolean,
  resources = getStore().resources,
) {
  const course = getCourse(level, courseSlug, exposeUnpublishedMetadata, resources);
  for (const section of course.sections) {
    const lesson = section.lessons.find((l) => l.lessonId === lessonId);
    if (lesson) {
      const resource = resources.find(
        (r) => r.public_resource_code === lesson.resourceCode,
      );
      const published = resource?.is_published === true;
      return {
        level: course.level,
        courseSlug: course.courseSlug,
        courseTitle: course.courseTitle,
        lessonId: lesson.lessonId,
        title: lesson.title,
        numberStr: lesson.numberStr,
        sectionId: section.id,
        sectionTitle: section.title,
        hasVideo: true,
        // Never expose private provider URLs for unverified/unpublished media
        videoUrl:
          published && resource?.storage_provider === "synthetic"
            ? `/api/v1/media/synthetic/${resource.public_resource_code}`
            : null,
        resourceCode: lesson.resourceCode,
        isPublished: published,
        downloadAvailable: resource ? syntheticDownloadAvailable(resource) : false,
      };
    }
  }
  throw new AppError("NOT_FOUND", "Lesson not found", 404);
}

export function listResources(opts: {
  page: number;
  pageSize: number;
  type?: string;
  level?: string;
  category?: string;
  publishedOnly: boolean;
}) {
  const s = getStore();
  let rows = s.resources;
  if (opts.publishedOnly) rows = rows.filter((r) => r.is_published);
  if (opts.type) rows = rows.filter((r) => r.resource_type === opts.type);
  if (opts.level) {
    rows = rows.filter(
      (r) => r.jlpt_level === opts.level || r.jlpt_levels.includes(opts.level!),
    );
  }
  if (opts.category) rows = rows.filter((r) => r.category === opts.category);
  const total = rows.length;
  const start = (opts.page - 1) * opts.pageSize;
  const items = rows.slice(start, start + opts.pageSize).map(publicResourceView);
  return {
    items,
    page: opts.page,
    pageSize: opts.pageSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / opts.pageSize)),
  };
}

export function getResourceByCode(code: string, publishedOnly: boolean) {
  const r = getStore().resources.find((x) => x.public_resource_code === code);
  if (!r || (publishedOnly && !r.is_published)) {
    throw new AppError("NOT_FOUND", "Resource not found", 404);
  }
  return publicResourceView(r);
}

export function searchResources(
  query: string,
  opts: {
    page: number;
    pageSize: number;
    type?: string;
    level?: string;
    category?: string;
    subcategory?: string;
    course?: string;
    publishedOnly: boolean;
  },
) {
  const result = searchPublished(query, {
    page: opts.page,
    pageSize: opts.pageSize,
    type: opts.type,
    level: opts.level,
    category: opts.category,
    subcategory: opts.subcategory,
    course: opts.course,
    onlyPublished: opts.publishedOnly,
  });
  return {
    ...result,
    items: result.items.map(publicResourceView),
  };
}

export function resourceFilters(type?: string, publishedOnly = true) {
  const categories = new Map<string, { category: string; subcategory: string | null }>();
  const courses = new Map<string, { slug: string; title: string | null; level: string | null }>();
  for (const r of getStore().resources) {
    if ((publishedOnly && !r.is_published) || (type && r.resource_type !== type)) continue;
    if (r.category) categories.set(JSON.stringify([r.category, r.subcategory]), {
      category: r.category, subcategory: r.subcategory,
    });
    if (r.course) courses.set(JSON.stringify([r.course.slug, r.jlpt_level]), { ...r.course, level: r.jlpt_level });
  }
  return { categories: [...categories.values()], courses: [...courses.values()] };
}

export function listPdfs(opts: { page: number; pageSize: number; publishedOnly: boolean }) {
  return listResources({ ...opts, type: "pdf" });
}

export function findResourceEntity(code: string): ResourceRecord | undefined {
  return getStore().resources.find((r) => r.public_resource_code === code);
}

export function setPublication(code: string, published: boolean, actorId: string) {
  const r = findResourceEntity(code);
  if (!r) throw new AppError("NOT_FOUND", "Resource not found", 404);
  if (published) {
    if (!r.publication_eligible) {
      throw new AppError(
        "NOT_ELIGIBLE",
        "Resource is not publication-eligible (rights/review)",
        400,
      );
    }
    if (r.distribution_rights_status !== "verified_approved") {
      throw new AppError("RIGHTS_UNVERIFIED", "Distribution rights not verified", 400);
    }
    if (r.review_status === "pending_review") {
      throw new AppError("PENDING_REVIEW", "Resource still pending review", 400);
    }
  }
  r.is_published = published;
  recordAudit({ actorUserId: actorId, action: "resource.publication", resource: code,
    details: { is_published: published }, ip: null, userAgent: null });
  return publicResourceView(r);
}

export function bulkPublishRightsClearedVideos(actorId: string) {
  let publishedCount = 0;
  for (const r of getStore().resources) {
    if (
      r.resource_type === "video" &&
      r.storage_provider === "google_drive" &&
      r.distribution_rights_status === "verified_approved" &&
      r.publication_eligible &&
      r.review_status !== "pending_review" &&
      !r.is_published
    ) {
      r.is_published = true;
      publishedCount += 1;
    }
  }
  recordAudit({
    actorUserId: actorId,
    action: "resource.bulk_publish_videos",
    resource: "videos",
    details: { publishedCount },
    ip: null,
    userAgent: null,
  });
  return { publishedCount };
}
