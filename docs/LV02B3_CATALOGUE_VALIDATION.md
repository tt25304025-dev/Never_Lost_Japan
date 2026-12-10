# LV-02B.3 — Recovered catalogue validation
# ප්‍රතිසාධනය කළ පාඨමාලා දත්ත පරීක්ෂාව

**Readiness** — The timestamped package passed integrity and offline relational validation. All eight requested counts were independently reproduced. The data is ready for migration design and a future isolated staging rehearsal. Production publication and playback remain gated by title review, content approval and current media verification.

**සාරාංශය** — SHA-256 සහ දත්ත සම්බන්ධතා පරීක්ෂාව සාර්ථකයි. පාඩම් අනන්‍යතා 2,015ක් සහ පැරණි වීඩියෝ යොමු 1,937ක් තහවුරු විය. Japanese titles 930ක් අඩුයි. නව පද්ධතිය සැලසුම් කිරීමට දත්ත භාවිත කළ හැක. සැබෑ වීඩියෝ ප්‍රකාශනයට පෙර අවසර සහ දැනට Drive ගොනු ලබාගත හැකිද යන්න වෙනම පරීක්ෂා කළ යුතුයි.

## 1. Package and SHA-256 verification / ගොනු අඛණ්ඩතාව

- **Validated root** — `C:\Projects\Never Lost Japan\NeverLost_Recovery\recovery_20261209_002339_683`. The originally named `C:\NeverLost_Recovery\recovery_20261209_002339_683` was absent. The supplied project recovery folder contains the requested timestamped package and a separate earlier recovery export. The timestamped directory was used as the source of record.
- **Manifest result** — **36/36** listed files matched their SHA-256 hashes, totaling **14,860,041 bytes**. No missing, duplicate, escaping or mismatched entries were found. The other two files in the 38-file package are `checksums/SHA256SUMS.txt` and `checksums/verification.json`. They are checksum sidecars outside the payload manifest. The independently computed manifest digest matched the digest recorded in `verification.json`.
- **Manifest SHA-256** — `1b9796da7e16786e5c60af34a92b1a67f37160b97e5cf642e44925fa883b4a6e`. This verifies the delivered bytes against the supplied manifest. The sidecars carry no independent signature proving provenance.
- **Boundaries** — The originals and application source received no writes. No recovery script, database, Drive connection or import was run. This report contains source lesson IDs needed for recovery and omits provider IDs, URLs and private paths from asset records.

Project එකේ recovery folder එක තුළ තිබූ timestamped package එක භාවිත කළා. Manifest එකේ සඳහන් files 36ම hash වලට ගැළපුණා. Checksum files දෙක payload list එකෙන් පිටත තිබුණත් manifest digest එක verification record එක සමඟ ගැළපුණා. මුල් ගොනු වෙනස් කළේ නැහැ.

## 2. Independent counts / ස්වාධීන ගණන් තහවුරු කිරීම

| Metric / මිනුම | Expected | Observed | Evidence and interpretation |
| --- | ---: | ---: | --- |
| Unique lesson identities | 2,015 | **2,015** | Union of database composite keys, captured lesson observations, audits, title/sequence snapshots and upload records. Equals normalized JSON and CSV key sets. |
| Courses | 21 | **21** | Unique level/slug, seven per level. |
| Sections | 87 | **87** | Unique course/external section ID with valid parents and lessons. |
| Database lessons | 2,007 | **2,007** | Reconstructed through course and section foreign keys. |
| Video assets | 1,937 | **1,937** | A one-to-one relationship with database lessons marked as having video. |
| Distinct historical Drive IDs | 1,937 | **1,937** | Nonblank and distinct among stored asset records, field-equal in the mapping and normalized catalogue. No current provider check. |
| Usable Japanese titles | 1,085 | **1,085** | 971 selected from database titles and 114 additional local candidates with source evidence. |
| Missing Japanese titles | 930 | **930** | No usable Japanese title after title-evidence reconciliation. Selected title remains null. |

| Level | Identities | Courses | Sections | Database lessons | Video assets | Usable Japanese | Missing Japanese | Missing with historical video |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| N1 | 867 | 7 | 52 | 867 | 820 | 867 | 0 | 0 |
| N2 | 601 | 7 | 7 | 601 | 601 | 12 | 589 | 589 |
| N3 | 547 | 7 | 28 | 539 | 516 | 206 | 341 | 333 |
| **Total** | **2,015** | **21** | **87** | **2,007** | **1,937** | **1,085** | **930** | **922** |

### What was checked / පරීක්ෂා කළ සාක්ෂි

| Package files | Independent check |
| --- | --- |
| `database_catalogue/catalogue_tables.json` and `catalogue_schema.sql` | Reconstructed each lesson key as `lessons.section_id → sections.course_id → (courses.level_code, courses.slug, lessons.external_lesson_id)`. Checked PKs, scoped uniqueness, FK joins, `has_video`, original stored titles, display numbers, order and recorded physical row pointers. All four recovered tables contain rows. |
| `reports/recovered_catalogue.json` and `.csv` | Compared all 2,015 rows field-for-field, including decoded provenance, ordered status flags, booleans and CSV empty cells for JSON nulls. Every DB-backed catalogue lesson matched the four-table projection. |
| `course_structure/recovered_course_structure.json` and both N3 Kanji snapshots | Walked every parent-child edge and compared section identity/title and lesson fields/order with the relational and normalized data. The snapshot IDs and positions were checked against relational order. |
| `mapping_files/recovered_video_mapping.json` and `upload_evidence/historical_upload_paths.{json,txt}` | Joined DB asset, mapping, catalogue and upload evidence by the composite key. All 1,937 paths follow `level/courseSlug/sourceLessonId.mp4`. Filenames, storage paths and mapped IDs agree among the fields that carry them. All assets had successful historical copy evidence. Upload JSON records 2,749 copy and 3,555 error events; counts refer to events, so neither count is the number of assets. |
| `original_metadata/*.metadata.json`, both `missing-*-audit.json` files, and N3 Kanji JSONs | Independently reclassified title evidence by key and recomputed missing/title counts, scoped manifest observations and audit-only identities. Verified selected original text and provenance references against the sources in the package. |
| `reports/metadata_conflicts.json` and `missing_metadata.json` | Compared the scoped outcomes, including the exact 930 missing-title keys, 1,213 missing display numbers and 1,867 independently uncorroborated teaching positions. |
| `database_catalogue/offline_database_integrity.json` and `offline_database_log_index.json` | Compared reported primary-index and binlog catalogue row counts to the delivered table files. The supplied recovery evidence records 4,052 matched writes and 8,104 selected CRC32 checks. This mission validated the exported projections and the evidence reports. The physical VHDX and binary logs were not re-extracted. |
| `reports/recovery_inventory.json`, `NEVERLOST_RECOVERY_REPORT.md` and supporting archive, Git, editor history, image and storage reports | Inspected package provenance and previous search coverage to plan targeted follow-up. The generator and method sources are checksummed reference material. |

Source lesson එකක් හඳුනාගන්නේ `(level, courseSlug, sourceLessonId)` යන එකතුවෙන්. Database, hierarchy, JSON, CSV සහ video mapping එකම key එකෙන් ගැළපුණා. පැරණි Drive IDs 1,937ක් වෙනස් බව දත්තවලින් තහවුරු වුවත්, දැනට Drive එකේ file තිබීම හෝ playback එක පරීක්ෂා කළේ නැහැ.

## 3. Gaps, duplicates and provenance / අඩු දත්ත සහ ගැටුම්

- **Eight audit-only keys.** `N3/vocabulary/1975` through `1982` have an exact source route and course identity but no lesson row, assigned section, persisted order, Japanese title or asset. Preserve in a separate staging state. The other **70** records without legacy video have actual DB lessons with `has_video=false`. No orphaned DB or asset rows were found.
- **Title classification.** Japanese-script text was screened after Unicode NFKC and whitespace folding and after excluding ID labels, unavailable-message placeholders and titles that only repeat the course label. A usable title must have one substantive normalized candidate. The selected original string is preserved with source and exact observation or row pointer. **1,015** historical video assets have usable Japanese titles. The **114** local additions retain candidate provenance. The package contains **zero verified English titles** and 802 explicit display numbers.
- **Variants and duplicates.** N1 `reading/726` and N3 `kanji/2104` have typographic variants that collapse under comparison. Original spelling and spacing remain in provenance. No competing substantive Japanese title groups, duplicate composite lesson keys, duplicate Drive IDs, storage-path collisions or mismatched video flags were found. There are **2,719** keyed capture observations for **1,960** keys, with **759** repeats spread over **687** keys. Seven unkeyed capture lines cannot be joined by identity. Bare source numbers happen to be unique in this recovery; the import contract still uses the full composite key.
- **Order and hierarchy.** All 21 persisted course lesson sequences are contiguous and 2,007 rows have legacy lesson order. All 87 sections have a parent and all contain lessons. The 148 N3 Kanji snapshot positions match the persisted course order. The captured DOM groups all 148 lessons in one populated block, while the DB has **22** N3 Kanji sections. Preserve those two evidence types separately. The remaining 1,867 identities consist of 1,859 with legacy order only and eight with no stored order. Section labels and ordering may reflect the old application and require separate evidence if claimed as original source chapter breaks.
- **Asset completeness.** All 1,937 rows have a historical path and Drive ID. All lack file size and media SHA-256. No renamed file, current sharing permission, provider availability, playable media or publication rights were verified.

Japanese titles නැති 930න් 922කට පැරණි video asset එකක් තිබෙනවා. අනිත් අට N3 vocabulary audit records පමණයි. ඒවාට chapter එකක් හෝ lesson order එකක් අනුමාන කර ඇතුළත් නොකරන්න. Legacy order එක පාඩම් 2,007කට තිබුණත්, මූලාශ්‍ර sequence එකෙන් ස්වාධීනව තහවුරු වී ඇත්තේ N3 Kanji පාඩම් 148ක් පමණයි.

## 4. Proposed PostgreSQL migration / යෝජිත දත්ත මාරුව

1. **Freeze the input.** Reference the verified manifest digest as an immutable import batch. Use an access-restricted copy outside source control and build inputs. The workspace recovery folder is inside the project and has no dedicated entry in the root ignore file. Before any future add/push, ensure the archive and generated provider data are excluded and check the intended staged file list. Use `catalogue_tables.json` for persisted structure, normalized JSON for enriched fields, and raw snapshots/audits for provenance. CSV is a verified interchange view and contains private fields, so it is unsuitable for public clients.
2. **Stage and validate offline.** Parse structured JSON in a later authorized isolated rehearsal. Stage the four legacy tables, source observations, old ID crosswalks and audit-only rows. Preserve exact text and separate comparison normalization. Record expected counts, supplied timestamps, legacy IDs, recorded page/offset, batch digest, title assessment and verified sequence evidence. Validate parent relationships, scoped identities and one-to-one assets before promotion. Quarantine contradictions, duplicates and the eight sectionless records. Do not add artificial sections or sort values to force a join.
3. **Promote via a single transactional import.** Use PostgreSQL UUIDs for application-facing IDs and BigInt only for legacy references. Migrate dependency order `levels → courses → sections → lessons → private media assets`. A unique source crosswalk stabilizes IDs across runs. Insert or update only the appropriate evidence fields under explicit merge rules. Protect reviewed titles/status from older imports and avoid replacing verified values with null. Re-run against a scratch database to prove idempotence, rollback and scope isolation. Compare counts, ordered lists, nulls, content hashes and selected original Unicode text before accepting a batch.
4. **Keep production draft until reviewed.** PostgreSQL RLS and Hono should enforce publication and access policy. Public projections exclude storage paths, source pointers where sensitive, and provider IDs. Use verified Supabase identity plus current approval/ban state for media operations, with separate administrator checks. Limit and audit access to private mappings. Do not import legacy user, credential, session or unrelated archive data. Coordinate authorized media verification and publication rights in later phases.
5. **Resolve the Drive playback boundary before launch.** The shared contract uses a first-party opaque access reference. Any direct Drive embed URL or followed redirect can reveal the underlying provider ID to the browser. If provider IDs must stay hidden from the client, direct embed delivery remains unavailable under that policy. Review a compliant delivery design and its costs separately. Keep recovered media unavailable in public DTOs until the access path is approved.

| Proposed relation | Fields and constraints |
| --- | --- |
| `catalogue.levels` | Level code PK and display order. Recovered input covers N1–N3. |
| `catalogue.courses` | UUID PK, level FK, exact source slug, original title, legacy order, publication state. Unique level/slug in the approved source namespace. |
| `catalogue.sections` | UUID PK, course FK, exact external section ID/title and `legacy_sort_order`. Unique course/external section ID and indexed ordered reads. |
| `catalogue.lessons` | UUID PK, course and section FKs with same-course enforcement, source lesson ID, original raw title, nullable selected Japanese/English fields, nullable display number, explicit legacy order and optional independent source position. Uniqueness on source system/course/source ID; use ordered reads and enforce validated per-course sequence on promoted rows. |
| `private.legacy_crosswalk` and `private.import_batches` | Map legacy keys/PKs to stable UUIDs. Batch digest, origin, parser version, expected and observed totals, audit result and promotion time. |
| `private.catalogue_observations` | Record title, order and hierarchy evidence with field, raw value, confidence, artifact/checksum, row locator and batch. Preserve audit-only identities with nullable relational target until resolved. |
| `private.media_assets` | Asset UUID, lesson FK, provider, private external ID/path, verification state/time and nullable file size/checksum. Unique provider/object key, and one recovered published asset per lesson for this source. Deny anonymous/client access. |

Migration එකේ raw titles සහ comparison සඳහා normalize කළ text වෙනම තබන්න. PostgreSQL UUID එක, source lesson ID එක සහ Drive ID එක වෙන වෙනම තිබිය යුතුයි. Provider IDs සහ source evidence private tables තුළ තබා Hono හරහා අවසර පරීක්ෂා කරන්න. Direct Drive preview එකෙන් ID එක browser එකට පෙනෙන නිසා playback design එකට වෙනම තීරණයක් අවශ්‍යයි.

## 5. Proposed React and Hono contracts / යෝජිත TypeScript contracts

Candidate contracts for later shared runtime schemas. Public results expose only reviewed catalogue metadata. The opaque first-party media reference is session-bound and must be separately authorized.

```ts
export type Level = "N1" | "N2" | "N3" | "N4" | "N5";
export type Id = string;
export type MediaState = "unavailable" | "access_required" | "available";

export interface LessonSummary {
  id: Id;
  displayNumber: string | null;
  titleJa: string | null;
  titleEn: string | null;
  position: number;
  mediaState: MediaState;
}

export interface Section {
  id: Id;
  title: string;
  position: number;
  lessons: LessonSummary[];
}

export interface CourseSummary {
  id: Id;
  level: Level;
  slug: string;
  title: string;
  position: number;
  lessonCount: number;
}

export interface CourseDetail extends CourseSummary {
  sections: Section[];
}

export interface LessonDetail extends LessonSummary {
  courseId: Id;
  sectionId: Id;
  previousLessonId: Id | null;
  nextLessonId: Id | null;
}

export interface LessonMediaGrant {
  accessRef: string;
  expiresAt: string;
}

export interface CatalogueClient {
  listCourses(level: Level): Promise<CourseSummary[]>;
  course(id: Id): Promise<CourseDetail>;
  lesson(id: Id): Promise<LessonDetail>;
  requestMedia(lessonId: Id): Promise<LessonMediaGrant>;
}

export interface ApiError {
  code: "INVALID_INPUT" | "UNAUTHENTICATED" | "FORBIDDEN"
      | "NOT_FOUND" | "MEDIA_UNAVAILABLE" | "RATE_LIMITED";
  requestId: string;
}

export interface StagedLessonKey {
  level: Level;
  courseSlug: string;
  sourceLessonId: number;
}
```

`StagedLessonKey` can be shared with importer schema validation. Private asset records belong in server-only types. The `position` fields are the approved application ordering. The import stores order evidence separately. Render generic UI text for missing titles without persisting that text as a recovered title. Validate request IDs and status codes and use no-store responses for grants.

## 6. Synthetic N1 fixture design / කෘත්‍රිම N1 පරීක්ෂණ දත්ත

Use a fixture adapter for the contracts above. Every entity uses a `fixture-` ID, and course slugs use `fixture-` to prevent accidental matching to imported content. Use app-owned placeholder artwork and a playable test stub or no video source, according to the state. Both title fields are null. Generic English interface copy such as “Lesson 01” is derived from the fixture number and is not metadata. This deliberately exercises nullable rendering. Verified Unicode text handling can be tested via a separately labelled generic UI string, without inserting invented Japanese or English lesson titles.

| Synthetic group | Sections and lessons in order | Response scenarios |
| --- | --- | --- |
| `fixture-n1-ordering` | `fixture-section-b` position 1 contains `fixture-lesson-z` (#01) and `fixture-lesson-a` (#02). `fixture-section-a` position 2 contains `fixture-lesson-m` (#03). Use a fake course/section label marked as fixture UI copy. | ID order differs from teaching order. Previous/next crosses sections. Lesson #01 is `access_required` for guests and has an opaque mock grant for approved test users. #02 is unavailable. #03 simulates a grant expiring and a denied retry for a banned test user. |
| `fixture-n1-empty` | No sections or lessons, `lessonCount=0`. | Empty course, loading and request error variants via adapter. |
| Access fixture profiles | Guest, pending, approved and banned synthetic states. | Test controlled response codes and safe UI fallback. No real account, credentials, provider ID, storage path or source dataset. |

මෙම fixture එක UI වර්ධනයට පමණයි. සැබෑ titles හෝ Drive IDs භාවිත කරන්නේ නැහැ. Lesson sequence එක ID sort එකට වෙනස් කර තබා previous/next, empty state සහ access denied තත්ත්ව පරීක්ෂා කරන්න.

## 7. Targeted title recovery / ඉලක්කගත title ප්‍රතිසාධනය

Use Appendix A as the exact query/merge list. Start with N2 grammar (198), N3 grammar (152), N2 kanji (146) and N2 vocabulary (109). These four groups account for **605** of the 930 gaps. Prior search reports already cover the broad accessible disk, archives, local Git objects/editor histories and three offline images. Repeating those searches against the same artefacts is unlikely to recover new evidence.

| Priority | Targeted source or decision |
| --- | --- |
| 1 | Ask the owner for a known earlier computer, named backup or export from the original workspace. Inspect only `neverlost-content/lessons-import.json`, matching `course-titles-*.json` and `course-order-*.json`, known exports/seed generation directories and catalogue-specific snapshots. Match all candidates against Appendix A by composite key and retain exact provenance. |
| 2 | If an identified older database backup exists, obtain a read-only extraction of the four catalogue tables from a verified working copy. Prior search lacked access to the Windows MySQL data directory and VSS enumeration. Pursue these only if a relevant historical catalogue or dated restore point is confirmed and access is authorized. Re-extracting the same Docker dataset would corroborate existing rows rather than expand coverage. |
| 3 | Check newly supplied title/structure exports for the eight N3 vocabulary audit-only IDs. Seek exact section and teaching position evidence, as well as titles. For other missing lessons, a reviewed title join can enrich metadata independently of media access. |
| 4 | Merge additions as append-only observations, compare Unicode-folded candidates and preserve prior values. Confirm a second import produces zero unintended changes. Keep unresolved fields null and every migrated resource draft until approved. Current Drive validation and distribution permissions belong to a separate authorized pass. |

සම්පූර්ණ disk scan එක නැවත නොකරන්න. වෙනත් පරණ පරිගණකයක හෝ දිනය දන්නා backup එකක target files පමණක් සොයන්න. Appendix A හි composite keys මත title records ගැළපෙන්න. අලුත් සාක්ෂි නැති තැන `null` තබා දත්ත අනුමාන නොකරන්න.

## Appendix A. Exact missing Japanese title recovery list / Japanese titles අඩු පාඩම්වල නිශ්චිත ලැයිස්තුව

Generated from the independently reconciled null and placeholder title evidence. Each value is a decimal **source lesson ID**, scoped by the headings for level and exact course slug. IDs are sorted for lookup. Their presentation order does not represent teaching order. The eight N3 vocabulary audit-only IDs are included.

### N1

No missing Japanese titles among the 867 recovered identities. / Japanese title අඩු සටහන් නැත.

### N2

#### `finaltest_N2` — 4

```text
3151, 3152, 3153, 3154
```

#### `grammar` — 198

```text
1047, 1048, 1049, 1050, 1051, 1052, 1053, 1054, 1055, 1056, 1057, 1058, 1059, 1060, 1061, 1062, 1063, 1064, 1065, 1066
1067, 1068, 1069, 1070, 1071, 1072, 1073, 1074, 1075, 1076, 1077, 1078, 1079, 1080, 1081, 1082, 1083, 1084, 1085, 1086
1087, 1088, 1089, 1090, 1091, 1092, 1093, 1094, 1095, 1096, 1097, 1098, 1099, 1100, 1101, 1102, 1103, 1104, 1105, 1106
1107, 1108, 1109, 1110, 1111, 1112, 1113, 1114, 1115, 1116, 1117, 1118, 1119, 1120, 1121, 1122, 1123, 1124, 1125, 1126
1127, 1128, 1129, 1130, 1131, 1132, 1133, 1134, 1135, 1136, 1137, 1138, 1139, 1140, 1141, 1142, 1143, 1144, 1145, 1146
1147, 1148, 1149, 1150, 1151, 1152, 1153, 1154, 1155, 1156, 1157, 1158, 1159, 1160, 1161, 1162, 1163, 1164, 1165, 1166
1167, 1168, 1169, 1170, 1171, 1172, 1173, 1174, 1175, 1176, 1177, 1178, 1179, 1180, 1181, 1182, 1183, 1184, 1185, 1186
1187, 1188, 1189, 1190, 1191, 1192, 1193, 1194, 1195, 1196, 1197, 1198, 1200, 1201, 1202, 1203, 1204, 1205, 1206, 1207
1208, 1209, 1210, 1211, 1212, 1213, 1214, 1215, 1216, 1217, 1218, 1219, 1220, 1221, 1222, 1223, 1224, 1225, 1226, 1227
1228, 1229, 1230, 1231, 1232, 1233, 1234, 1235, 1236, 1237, 1238, 1239, 1240, 1241, 1242, 1243, 1244, 1245
```

#### `kanji` — 146

```text
1246, 1247, 1248, 1249, 1250, 1251, 1252, 1253, 1254, 1255, 1256, 1257, 1258, 1259, 1260, 1261, 1262, 1263, 1264, 1265
1266, 1267, 1268, 1269, 1270, 1271, 1272, 1273, 1274, 1275, 1276, 1277, 1278, 1279, 1280, 1281, 1282, 1283, 1284, 1285
1286, 1287, 1288, 1289, 1290, 1291, 1292, 1293, 1294, 1295, 1296, 1297, 1298, 1299, 1300, 1301, 1302, 1303, 1304, 1305
1306, 1307, 1308, 1309, 1310, 1311, 1312, 1313, 1314, 1315, 1316, 1317, 1318, 1319, 1320, 1321, 1322, 1324, 1325, 1326
1327, 1328, 1329, 1330, 1331, 1332, 1333, 1334, 1335, 1336, 1337, 1338, 1339, 1340, 1341, 1342, 1343, 1344, 1345, 1346
1347, 1348, 1349, 1350, 1351, 1352, 1353, 1356, 1357, 1358, 1359, 1360, 1361, 1362, 1363, 1364, 1365, 1366, 1367, 1368
1369, 1370, 1371, 1372, 1373, 1374, 1375, 1376, 1377, 1378, 1379, 1380, 1381, 1382, 1383, 1384, 1385, 1386, 1387, 1388
1389, 1390, 1391, 1392, 1393, 1394
```

#### `listening` — 29

```text
1430, 1431, 1432, 1433, 1434, 1435, 1436, 1437, 1438, 1439, 1440, 1441, 1442, 1443, 1444, 1445, 1446, 1447, 1448, 1449
1450, 1451, 1452, 1453, 1454, 1455, 1456, 1457, 1458
```

#### `reading` — 21

```text
1401, 1402, 1403, 1404, 1405, 1406, 1407, 1411, 1412, 1413, 1414, 1416, 1417, 1418, 1419, 1420, 1421, 1422, 1423, 1424
1425
```

#### `test` — 82

```text
1461, 1462, 1463, 1464, 1465, 1466, 1467, 1468, 1469, 1470, 1471, 1472, 1473, 1474, 1475, 1476, 1477, 1478, 1479, 1480
1481, 1482, 1483, 1484, 1485, 1486, 1487, 1488, 1489, 1490, 1491, 1492, 1493, 1494, 1495, 1496, 1497, 1498, 1499, 1500
1501, 1504, 1505, 1506, 1507, 1508, 1509, 1510, 1511, 1512, 1513, 1514, 1515, 1516, 1517, 1518, 1519, 1520, 1521, 1522
1523, 1524, 1525, 1526, 1527, 1528, 1529, 1530, 1531, 1532, 1533, 1534, 1535, 1536, 1537, 1538, 1539, 1540, 1541, 1542
1543, 1545
```

#### `vocabulary` — 109

```text
931, 932, 933, 934, 935, 936, 937, 938, 939, 940, 941, 942, 943, 944, 945, 947, 953, 954, 955, 956
957, 958, 959, 960, 961, 962, 963, 964, 965, 966, 967, 968, 969, 970, 971, 972, 973, 974, 975, 976
977, 978, 979, 980, 981, 982, 983, 984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 996
997, 998, 999, 1000, 1001, 1002, 1003, 1004, 1005, 1006, 1007, 1008, 1009, 1010, 1011, 1012, 1013, 1014, 1015, 1016
1017, 1018, 1019, 1020, 1021, 1022, 1023, 1024, 1025, 1026, 1027, 1028, 1029, 1030, 1031, 1032, 1033, 1034, 1035, 1036
1037, 1038, 1039, 1040, 1041, 1042, 1043, 1044, 1045
```

### N3

#### `grammar` — 152

```text
1788, 1789, 1791, 1793, 1795, 1797, 1802, 1804, 1805, 1806, 1807, 1808, 1809, 1810, 1811, 1812, 1813, 1814, 1815, 1816
1817, 1818, 1819, 1820, 1821, 1822, 1823, 1824, 1825, 1826, 1827, 1828, 1829, 1830, 1831, 1832, 1833, 1834, 1835, 1836
1837, 1838, 1839, 1840, 1841, 1842, 1843, 1844, 1845, 1846, 1847, 1848, 1849, 1850, 1851, 1852, 1853, 1854, 1855, 1856
1857, 1858, 1859, 1860, 1861, 1862, 1863, 1864, 1865, 1866, 1867, 1868, 1869, 1870, 1871, 1872, 1873, 1874, 1875, 1876
1877, 1878, 1879, 1880, 1881, 1882, 1883, 1884, 1885, 1886, 1887, 1888, 1889, 1890, 1891, 1892, 1893, 1894, 1895, 1896
1897, 1902, 1903, 1904, 1905, 1906, 1907, 1908, 1909, 1910, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918, 1919, 1920
1921, 1922, 1923, 1924, 1925, 1926, 1927, 1928, 1929, 1930, 1931, 1932, 1933, 1934, 1935, 1936, 1937, 1938, 1939, 1940
1941, 1942, 1943, 1944, 1945, 1946, 1947, 1948, 1949, 1950, 1951, 1952
```

#### `listening` — 26

```text
2042, 2043, 2044, 2045, 2046, 2047, 2048, 2049, 2050, 2051, 2052, 2053, 2054, 2055, 2056, 2057, 2058, 2059, 2060, 2061
2062, 2063, 2064, 2065, 2066, 2067
```

#### `reading` — 15

```text
1959, 1960, 1961, 1962, 1963, 1964, 1965, 1966, 1967, 1968, 1969, 1970, 1971, 1972, 1973
```

#### `test` — 59

```text
1992, 1993, 1994, 1995, 1996, 1997, 1998, 1999, 2000, 2001, 2002, 2003, 2004, 2005, 2006, 2007, 2008, 2009, 2010, 2011
2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030, 2031
2032, 2033, 2034, 2068, 2069, 2070, 2071, 2072, 2073, 2074, 2075, 2076, 2077, 2078, 2079, 2080, 2081, 2082, 2083
```

#### `vocabulary` — 89

```text
1705, 1706, 1707, 1708, 1709, 1710, 1711, 1712, 1713, 1714, 1715, 1716, 1717, 1718, 1719, 1720, 1721, 1722, 1725, 1726
1727, 1728, 1729, 1730, 1731, 1732, 1733, 1734, 1735, 1736, 1737, 1738, 1739, 1740, 1741, 1742, 1743, 1744, 1745, 1746
1747, 1748, 1749, 1750, 1751, 1752, 1753, 1754, 1755, 1756, 1757, 1758, 1759, 1760, 1761, 1762, 1763, 1764, 1765, 1766
1767, 1768, 1769, 1770, 1771, 1772, 1773, 1774, 1775, 1776, 1777, 1778, 1779, 1780, 1781, 1782, 1783, 1784, 1785, 1786
1787, 1975, 1976, 1977, 1978, 1979, 1980, 1981, 1982
```

## Final readiness / අවසාන තක්සේරුව

**Validated for design and an isolated future rehearsal.** Use the 2,007 relational lessons for structured staging and preserve eight audit-only identities for investigation. Keep the 930 Japanese title gaps, all unverified English titles and incomplete provenance fields explicit. Production import and publication remain pending authorization, access-control tests, rights review and current media verification.

**අවසන් තීරණය** — catalogue එක staging සැලසුම් කිරීමට සූදානම්. Production import හෝ publication තවම සිදු කර නැහැ. ඉතිරි titles, audit-only පාඩම්, Drive අවසර සහ playback තහවුරු කිරීම වෙනම සම්පූර්ණ කළ යුතුයි.
