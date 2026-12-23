
import type { ResourceRecord } from "../types";

export function localDemoResources(mocks: ResourceRecord[]): ResourceRecord[] {
  const video = mocks.find((r) => r.public_resource_code === "MOCK-VID-001")!;
  const pdf = mocks.find((r) => r.public_resource_code === "MOCK-PDF-001")!;
  const ordered = ["N1", "N2", "N3"].flatMap((level, index) => [20, 10].map((lessonId, position) => ({
    ...video,
    resource_id: `00000000-0000-4000-8100-${index}${String(lessonId).padStart(11, "0")}`,
    public_resource_code: `DEMO-VIDEO-${level}-${position + 1}`,
    download_allowed: position === 0,
    japanese_title: "サンプル文法レッスン " + (position + 1),
    english_title: `Demo ${level} grammar lesson ${position + 1}`,
    search_aliases: ["Demo grammar", "Synthetic lesson"],
    jlpt_level: level,
    jlpt_levels: [level],
    course: { slug: "v1-synthetic", title: "Synthetic practice course" },
    section: { id: "practice", title: "Practice" },
    teaching_order: { course_order: 9999, section_order: 1, lesson_order: position + 1 },
    source_lesson: { ...video.source_lesson!, course_slug: "v1-synthetic", section_id: "practice",
      source_lesson_id: lessonId, number_str: String(position + 1) },
  })));
  const worksheets = Array.from({ length: 24 }, (_, index) => {
    const level = ["N1", "N2", "N3", "N4", "N5"][index % 5];
    const topic = index % 2 ? "Vocabulary" : "Reading";
    return {
      ...pdf,
      resource_id: `00000000-0000-4000-8200-${String(index + 1).padStart(12, "0")}`,
      public_resource_code: `DEMO-PDF-${String(index + 1).padStart(3, "0")}`,
      japanese_title: null,
      english_title: `Demo ${topic.toLowerCase()} worksheet ${index + 1}`,
      search_aliases: ["Synthetic worksheet"],
      jlpt_level: level,
      jlpt_levels: [level],
      category: "Practice",
      subcategory: topic,
    };
  });
  return [...ordered, ...worksheets];
}
