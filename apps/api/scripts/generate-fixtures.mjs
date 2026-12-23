import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../..");
const src = path.join(
  root,
  "NeverLost_Recovery/LV02D_UNIFIED_RESOURCE_CATALOGUE/unified_resource_catalogue.private.json",
);
const mockSrc = path.join(
  root,
  "NeverLost_Recovery/LV02D_UNIFIED_RESOURCE_CATALOGUE/frontend_mock_catalogue.json",
);
const outDir = path.join(__dirname, "../fixtures");

function strip(r) {
  const sm = r.source_metadata || {};
  return {
    resource_id: r.resource_id,
    public_resource_code: r.public_resource_code,
    resource_type: r.resource_type,
    japanese_title: r.japanese_title,
    english_title: r.english_title,
    search_aliases: r.search_aliases || [],
    jlpt_level: r.jlpt_level,
    jlpt_levels: r.jlpt_levels || [],
    category: r.category,
    subcategory: r.subcategory,
    course: r.course,
    section: r.section,
    teaching_order: r.teaching_order,
    title_confidence: r.title_confidence,
    review_status: r.review_status,
    distribution_rights_status: r.distribution_rights_status,
    publication_eligible: false,
    is_published: false,
    storage_provider: r.storage_provider,
    has_storage_ref: !!(
      r.private_storage_reference &&
      Object.keys(r.private_storage_reference).length
    ),
    source_lesson: {
      jlpt_level: sm.jlpt_level ?? r.jlpt_level ?? null,
      course_slug: sm.course_slug ?? r.course?.slug ?? null,
      course_title: sm.course_title ?? r.course?.title ?? null,
      source_lesson_id: sm.source_lesson_id ?? null,
      section_id: sm.section_id ?? r.section?.id ?? null,
      section_title: sm.section_title ?? r.section?.title ?? null,
      course_order: sm.course_order ?? r.teaching_order?.course_order ?? null,
      section_order: sm.section_order ?? r.teaching_order?.section_order ?? null,
      lesson_order: sm.lesson_order ?? r.teaching_order?.lesson_order ?? null,
      number_str:
        sm.number_str ??
        (sm.source_lesson_id != null ? String(sm.source_lesson_id) : null),
      pdf_open_status: sm.pdf_open_status ?? null,
      repair_on_open: sm.repair_on_open ?? null,
      open_error: sm.open_error ?? sm.pdf_open_error ?? null,
      library_id: sm.library_id ?? null,
      display_title: sm.display_title ?? null,
    },
  };
}

function assertNoPrivateLeak(resources) {
  for (const r of resources) {
    const s = JSON.stringify(r);
    if (
      s.includes("private_storage_reference") ||
      s.includes("google_drive_file_id") ||
      /"file_id"\s*:/.test(s) ||
      /"sha256"\s*:/.test(s) ||
      s.includes("Library/")
    ) {
      throw new Error(`Private data leak in ${r.public_resource_code}`);
    }
  }
}

const data = JSON.parse(fs.readFileSync(src, "utf8"));
const publicResources = data.map(strip);
assertNoPrivateLeak(publicResources);
fs.writeFileSync(
  path.join(outDir, "public_catalogue.json"),
  JSON.stringify(publicResources),
);

// Slim worker fixture: first 8 lessons per course (metadata only, unpublished)
const byCourse = new Map();
for (const r of publicResources.filter((x) => x.resource_type === "video")) {
  const key = `${r.jlpt_level}/${r.course?.slug}`;
  const list = byCourse.get(key) || [];
  list.push(r);
  byCourse.set(key, list);
}
const slimVideos = [];
for (const list of byCourse.values()) {
  list.sort(
    (a, b) =>
      (a.teaching_order?.lesson_order ?? 0) - (b.teaching_order?.lesson_order ?? 0),
  );
  slimVideos.push(...list.slice(0, 8));
}
const slimPdfs = publicResources
  .filter((r) => r.resource_type === "pdf")
  .slice(0, 20);
const slim = [...slimVideos, ...slimPdfs];
assertNoPrivateLeak(slim);
fs.writeFileSync(path.join(outDir, "slim_catalogue.json"), JSON.stringify(slim));

const mock = JSON.parse(fs.readFileSync(mockSrc, "utf8"));
const publishedMocks = mock.map((m) => ({
  resource_id: m.resource_id,
  public_resource_code: m.public_resource_code,
  resource_type: m.resource_type,
  japanese_title: m.japanese_title,
  english_title: m.english_title,
  search_aliases: m.search_aliases || [],
  jlpt_level: m.jlpt_level,
  jlpt_levels: m.jlpt_level ? [m.jlpt_level] : [],
  category: m.category,
  subcategory: null,
  course:
    m.resource_type === "video"
      ? {
          slug: "demo",
          title: typeof m.course === "string" ? m.course : "Demo course",
        }
      : null,
  section: m.resource_type === "video" ? { id: "1", title: "Demo" } : null,
  teaching_order:
    m.resource_type === "video"
      ? {
          course_order: 1,
          section_order: 1,
          lesson_order: 1,
          source_order_corroborated: true,
          source_teaching_position: 1,
        }
      : null,
  title_confidence: "VERIFIED",
  review_status: "approved",
  distribution_rights_status: "verified_approved",
  publication_eligible: true,
  is_published: true,
  download_allowed: true,
  storage_provider: "synthetic",
  has_storage_ref: true,
  source_lesson:
    m.resource_type === "video"
      ? {
          jlpt_level: m.jlpt_level,
          course_slug: "demo",
          course_title: typeof m.course === "string" ? m.course : "Demo course",
          source_lesson_id: 1,
          section_id: "1",
          section_title: "Demo",
          course_order: 1,
          section_order: 1,
          lesson_order: 1,
          number_str: "1",
          pdf_open_status: null,
          repair_on_open: null,
          open_error: null,
          library_id: null,
          display_title: null,
        }
      : null,
}));

publishedMocks.push({
  resource_id: "11111111-1111-4111-8111-111111111111",
  public_resource_code: "PDF-JP-999001",
  resource_type: "pdf",
  japanese_title: "新完全マスター",
  english_title: null,
  search_aliases: ["Shinkanzen Master", "新完全マスター", "PDF-JP-999001"],
  jlpt_level: "N3",
  jlpt_levels: ["N3"],
  category: "JLPT",
  subcategory: "grammar",
  course: null,
  section: null,
  teaching_order: null,
  title_confidence: "VERIFIED",
  review_status: "approved",
  distribution_rights_status: "verified_approved",
  publication_eligible: true,
  is_published: true,
  download_allowed: true,
  storage_provider: "synthetic",
  has_storage_ref: true,
  source_lesson: null,
});

assertNoPrivateLeak(publishedMocks);
fs.writeFileSync(
  path.join(outDir, "published_mocks.json"),
  JSON.stringify(publishedMocks, null, 2),
);

console.log(
  JSON.stringify({
    publicResources: publicResources.length,
    slim: slim.length,
    publishedMocks: publishedMocks.length,
    publicBytes: fs.statSync(path.join(outDir, "public_catalogue.json")).size,
    slimBytes: fs.statSync(path.join(outDir, "slim_catalogue.json")).size,
  }),
);
