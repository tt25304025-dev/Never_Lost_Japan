# LV-02B.1 — Legacy video mapping recovery
# පැරණි වීඩියෝ ගැළපීම් ප්‍රතිසාධනය

**8 December 2026 · Read-only investigation**

## 1. Finding / ප්‍රධාන සොයාගැනීම

The numeric basename in the legacy upload layout **was the source lesson ID**. The historical path was **`<JLPT level>/<course slug>/<source lesson ID>.mp4`**. The website obtained its Japanese titles, section names and lesson order from separate lesson metadata. Express joined on **`(level, courseSlug, lessonId)`** and sent the title and media URL in the response. Drive's own file ID was a separate provider identifier. It cannot be computed from the numeric filename.

**The new evidence is in the historical upload logs.** They record **1,937 distinct numeric MP4 paths** marked copied. Every one matches a locally captured lesson key, including the parent level and course. This proves the upload naming convention and establishes historical path-to-lesson matches. The logs do not verify today's Drive inventory, file IDs, sharing or playback. The original catalogue import and Drive-map JSON were not found.

පරණ upload path එකේ `<JLPT level>/<course slug>/<source lesson ID>.mp4` යන රටාව භාවිත විය. Filename එකේ අංකය මූලාශ්‍ර පාඩමේ ID එකයි. Japanese title, section සහ අනුපිළිවෙළ ලබාගෙන තිබෙන්නේ වෙනම lesson metadata එකකින්. Upload logs මගින් paths 1,937ක් local lesson records සමඟ ගැළපෙන බව තහවුරු විය. දැනට Drive එකේ තිබෙන files හෝ ඒවායේ Drive IDs මේ logs වලින් තහවුරු කළ නොහැක. **Drive videos නැවත නම් කිරීම අවශ්‍ය නැත.**

## 2. End-to-end trace / සම්පූර්ණ දත්ත ප්‍රවාහය

References below use **O** = `C:\Projects\nihongomori`, **V** = `O\New folder\VideoTools`, **J** = `O\platform\backend\src\main\java\com\neverlost\platform`, and **F** = `C:\Projects\Never Lost Japan\apps\web`. Line numbers are from the inspected local copies.

```mermaid
flowchart LR
  SRC["Source sidebar: course, source lesson ID, title"] --> CAP["Local capture and order metadata"]
  CAP -->|"Generator referenced; files absent"| JSON["Lesson import consumed by both backends"]
  SRC --> RAW["Raw title-based MP4"]
  RAW -->|"Staging wrapper referenced; implementation absent"| PATH["Level / course / source lesson ID .mp4"]
  PATH -->|"rclone copy; log evidence"| DRIVE["Historical Drive path"]
  DRIVE -.->|"Optional crosswalk; builder and output absent"| MAP["Drive map / row preview or provider reference"]
  JSON --> E["Express course and lesson APIs"]
  MAP -.-> E
  PATH -->|"Local playback preferred"| E
  E --> UI["Lesson card and native video player"]
  JSON --> S["Separate Spring catalogue and storage path"]
  S --> C["Local/cache or rclone path-based delivery"]
```

| Stage / පියවර | Confirmed behavior and exact evidence / සාක්ෂි |
| --- | --- |
| **1. Identify source lesson** | `V/scripts/collect_m3u8_urls.py:139–173` reads sidebar `data-lesson-id` and the text, builds the lesson-page path by appending that ID to the course path, and may prepend the catalogue's course label to the title. Lines 38–62 describe the lesson path pattern and write `title;lesson page reference;HLS reference`. The local files preserve the level, course slug and final numeric ID in the page-reference field. The playable HLS reference is a separate field. |
| **2. Capture order and titles** | `V/scripts/dump_course_structure.py:23–65,85` uses DOM traversal order for lessons and heuristic section grouping. `V/scripts/scrape_kanji_titles.py:88–109,148–172` captures sidebar text keyed by unique numeric ID and saves title JSON. `V/scripts/scrape_level_courses.py:50–105` preserves ordered sidebar rows and writes `course-order-*.json` and `course-titles-*.json`. Its generated section `1` is a wrapper for the captured rows. |
| **3. Produce raw files and stage numeric names** | `V/scripts/browser_download.py:31–38,203–220,240–247,401–408` uses sanitized title-based names. Four actual legacy local MP4s in `Downloads-N1` follow the title-style convention. `V/Import-All-Levels.cmd:3–11` references `generate_catalog_orders.py`, `generate_all_imports.py` and `move_videos_to_deploy.py` in that order. `V/Move-Videos.cmd:3–4` references the same move script. The staging code is missing. `V/last.md:153–181,187–213` documents the level/course/source-ID key and intended numeric layout, which the server and upload logs independently corroborate. Exact historical rename/transformation and collision handling in the missing code remain unknown. |
| **4. Copy to Drive** | `V/Upload-Videos-GDrive.ps1:49–50,85–96`, `Start-Upload-GDrive.ps1:35–36,92–102`, `Start-Upload-GDrive-Worker.ps1:21–22,35–45` and `upload-videos-gdrive.sh:7–8,32–41` copy the staging tree using rclone. They pass the staging directory and a Drive-directory destination and do not generate the numeric filenames. The relative level/course path is preserved in historical log records. |
| **5. Load legacy metadata** | `O/neverlost-backend/server.js:6–19,60–77` selects `lessons-import.json`, `drive-video-map.json` and the deployed local tree. The lesson JSON is read when queried. The optional Drive JSON is cached in process. `V/Start-App.ps1:27–28,41–45` identifies both JSONs and names `neverlost-content/scripts/sync_drive_links.py` for the missing Drive map. The builder and its output are absent. |
| **6. Express selects media** | `server.js:76–107` computes the scoped path key using the source ID. For a lesson with `hasVideo`, it prefers local media. With `USE_DRIVE_VIDEOS=true` it next tries row `drivePreviewUrl` and then map `[scopedPath].previewUrl`. Otherwise it emits the local URL derived from row `videoPath`, including when no file was found. `server.js:24–35,45–58,80–86` also has a source-folder fallback by filename substring or suffix, scoped only to level. The active branch consumes a preview URL. The source does not reveal how the missing builder obtained a Drive file ID, handled duplicates or generated the preview URL. |
| **7. Express selects title, section and order** | `server.js:111–144` lists courses from first-seen records and counts lesson/video flags. Lines 148–193 filter level and exact slug, sort lesson rows by `sortOrder`, group by `sectionId`/`sectionTitle`, and put `intro` ahead of numeric section IDs. The course response supplies a shortened `title`, full `displayTitle` and `numberStr`. Lines 197–223 look up the exact composite key and return the full row `title` with course/section metadata, number and `videoUrl`. |
| **8. Frontend receives metadata** | `F/lib/api.ts:1–5,24–68` defines the response shapes and calls the Express paths. `F/components/japanese/jlpt-n3/CourseHeroCard.tsx:25–29` reads course title and counts. `ChapterAccordion.tsx:18–25,44–63,84–97` uses API section/list order and renders `numberStr` and compact `title` through `F/components/japanese/jlpt-n1/chapter/LessonVideoCard.tsx:72–79`. `F/app/japanese/nihongo-mori/jlpt-n{1,2,3}/[courseSlug]/lesson/[lessonId]/page.tsx:14–26` passes numeric source ID plus level/slug. `F/components/japanese/jlpt-n3/LessonPlayer.tsx:18–22,39–64` displays course title, full lesson title and section name, and assigns `videoUrl` to native `<video>`. This shows the UI consumes the metadata rather than parsing a Drive filename. A Drive preview URL being returned by the API does not establish that it played in the native player. |

### Spring Boot implementation / Spring Boot ක්‍රමය

- `J/service/DataSeedRunner.java:55–71,73–125` reads the same missing import on a fresh catalogue. It groups courses by level/slug and sections by course and external section ID, then saves `lessonId` as the external ID and reads `title`, `numberStr` and `sortOrder` directly from the row. It creates a video asset with `storagePath` derived by removing `/videos/` from `videoPath` and stores optional `driveFileId`. Course subject rank is hardcoded (`lines 155–164`) and section rank is derived from numeric content (`90–101`), so neither method proves original order.
- `O/platform/backend/src/main/resources/db/migration/V1__init_schema.sql:27–74` distinguishes the generated lesson primary key from `external_lesson_id`. SQL uniqueness applies to `(section_id, external_lesson_id)`. `J/repository/LessonRepository.java:13–23,33` resolves external IDs by level and course and lists ordered lessons. Duplicate source IDs across sections of a single course could still make the course-level lookup ambiguous.
- `J/web/CourseController.java:22–42` and `J/service/CourseService.java:39–80,85–107,122–126` return ordered catalogue data, underlying DB ID and external lesson ID separately, and display labels derived from stored title. The copied frontend's catalogue and player use the Express paths instead.
- `J/web/StreamController.java:25–30` and `J/service/StreamService.java:63–99,102–127` accept the composite external key for issuance, then place the **database lesson ID** in the signed stream token and use that ID to read the video's **storage path**. `J/web/DevStreamController.java:32–40` passes the path to `J/streaming/VideoCacheService.java:27–58,110–115`, which checks cache/local storage or passes the remote-relative path to rclone. The streaming code does not use `driveFileId` to fetch the file. The Nginx alternative uses `J/web/InternalStreamController.java:20–38` to validate and return the path header, then reads the shared cache via `O/platform/nginx/conf.d/stream.conf:16–34`.

Spring database row ID, source lesson ID සහ Drive file ID යනු වෙන වෙනම අගයන් තුනකි. Spring stream token එකේ database ID එක භාවිත වුවත්, rclone file එක හොයන්නේ ගබඩා කළ path එකෙන්ය. Express UI එකට Japanese title, chapter සහ playback URL වෙනම ලබාදෙයි. Drive file නමෙන් title එක සාදා නැත.

## 3. Evidence recovered and search scope / හමු වූ සාක්ෂි

Searched both named projects, their hidden first-party files, the VideoTools and platform trees, the known expected content paths, and project-directory names under `C:\Projects` for related checkouts/backups. The earlier hyphenated NeverLost destination was absent. The only nested Git repository in the scoped roots was the vendored `O/New folder/yt-dlp/.git`; neither project root had application Git history. No identified old project backup, catalogue CSV, uploader object-ID manifest or database export was available in scope. Legacy SQL was schema/migrations and generated copies. Unrelated personal locations, accounts and unrelated projects were outside scope.

| Artifact / ගොනුව | What survived / හමු වූ දත්ත |
| --- | --- |
| `V/videos-n1.txt` | 923 data rows, 820 distinct parseable source keys. |
| `V/videos.txt` | 1,263 data rows, 1,256 parseable rows, 601 distinct N2 keys. Seven rows lack a structured lesson-page key (`lines 3–9`). |
| `V/videos-n3.txt` | 540 data rows, 539 distinct parseable source keys. |
| `V/videos-test.txt` | One data row without a structured lesson-page key (`line 2`). |
| `V/course-structure-n3-kanji.json` and `kanji-titles-n3.json` | Same 148 distinct IDs in the same order, all also in the N3 capture. The structure capture has the lessons in one populated section plus two empty entries. Twenty-two title strings agree verbatim between the two JSONs. The dedicated title snapshot contains Japanese-script title strings for all 148. Use the sequence as captured order and the dedicated titles as stronger evidence, with disagreements retained for review. Treat real subsection boundaries as unverified. |
| `V/missing-n1-audit.json` and `missing-n3-audit.json` | Historical `no_video` lists have 47 and 31 distinct keys respectively. The N1 list adds 47 keys and the N3 list adds 8 beyond the capture manifests. The other 23 N3 audit keys already occur in the capture. Neither audit has overlap with the logged copied paths. These are historical classifications, not current media availability. |
| `V/logs/gdrive-upload*.log` | 19 logs inspected locally with aggregate-only matching. Fifteen contain strict `<level>/<course>/<numeric>.mp4: Copied…` entries, totaling 2,749 copy markers and **1,937 distinct scoped paths**. Retries and failure markers coexist with historical success. Examples of audit line ranges are `gdrive-upload-20260617-124456.log:143–148`, `gdrive-upload-20260619-014343.log:1–1915`, `gdrive-upload-20260622-041929.log:3–1466` and `gdrive-upload-20260622-095409.log:1–36`. No Drive ID column/crosswalk was recovered from these logs. Raw logs and private URLs are omitted. |
| `V/Downloads*` | Four title-style local MP4s, all in `Downloads-N1`. `Downloads` and `Downloads-N3` contain no MP4s. Filename titles alone do not establish their media keys or upload status. |
| `O/neverlost-content/` | Expected folder absent. Missing outputs include `lessons-import.json`, `drive-video-map.json`, the `test-videos` staging tree, generated course orders/titles outside the N3 snapshot, and JSON/CSV artefacts referenced by historical notes. Missing script implementations include catalogue order generation, combined import, deployment staging, and `sync_drive_links.py`. |
| `O/japanvitta/materials/video-links.json` | Separate PDF-to-Drive index, already audited in LV-02B. It does not establish any Nihongo no Mori asset mappings. |

**Concrete example.** `V/videos-n3.txt:2` and both N3 snapshots identify the lesson key `(N3, kanji, 1546)`. `course-structure-n3-kanji.json:9` and `kanji-titles-n3.json:8–9` associate it with the first captured title, `#01　「人」の漢字`. `V/logs/gdrive-upload-20260619-014343.log:189` records a copy of `N3/kanji/1546.mp4`. The basename `1546` is the source ID. `#01` is the display number. The Drive file ID for this object is unknown.

උදාහරණයට, `N3/kanji/1546.mp4` file එකේ `1546` මූලාශ්‍ර පාඩමේ ID එකයි. `#01` යනු UI එකේ පාඩම් අංකයයි. Capture සහ upload log දෙකම එකම key එක දක්වයි. ඒ file එකේ Drive ID එක හෝ දැන් එය Drive එකේ තිබේද යන්න තහවුරු කර නැත.

## 4. Counts and matching outcomes / ගැළපීම් සහ ප්‍රමාණ

The local check split capture lines on semicolons and accepted numeric IDs from the lesson-page path only. It matched upload log lines with an explicit `Copied` marker and normalized parent level to upper case while preserving course-slug spelling and case. Counts use unique scoped keys.

| Population / කාණ්ඩය | N1 | N2 | N3 | Total |
| --- | ---: | ---: | ---: | ---: |
| Distinct capture metadata keys | 820 | 601 | 539 | **1,960** |
| Exact historical copied-path ↔ capture key joins | 820 | 601 | 516 | **1,937** |
| Capture keys without a recorded copy match | 0 | 0 | 23 | **23** |
| Copied-path keys without capture key | 0 | 0 | 0 | **0** |
| Additional audit-only lesson keys | 47 | 0 | 8 | **55** |
| Distinct keys across capture, logs, snapshots and audits | 867 | 601 | 547 | **2,015** |
| Current Drive IDs verified for Nihongo no Mori | 0 | 0 | 0 | **0** |

- **Exact identity with stronger title evidence.** Of the 148 N3 Kanji sequence records, 126 have an exact copied-path match and 22 do not. Across historically copied paths, **195** have a usable Japanese title candidate under a conservative screening rule. This uses dedicated N3 Kanji titles where present and a single normalized, non-placeholder Japanese-script capture label elsewhere. This is **126** from the N3 Kanji snapshot plus **57** other N3 capture candidates and **12** N2 capture candidates. The rule screens text, with no claim of independent language or title verification for capture-only candidates.
- **Ambiguous metadata.** There are **five** N1 joined keys with differing labels after removing the generated course prefix and normalizing Unicode/whitespace. Each has a placeholder plus a Japanese-script label. Retain both evidence records and review the non-placeholder candidate. The affected slug/ID pairs are `kanji/268`, `vocabulary/651`, `grammar/652`, `reading/726` and `listening/791`. For **1,737** other joined keys the surviving catalogue title evidence is placeholder-only under that rule. Repeat keys occur on 102 N1, 584 N2 and one N3 capture keys. A repeated capture row does not imply an additional object.
- **Missing joins.** Eight capture rows lack a structured source key, including the test row. Kept out of exact-match counts. Some contain source-ID-like text in titles, which can be a review hint. Twenty-three capture keys have no matching successful copy entry, and 55 audit-only keys have no capture or copy record. This is missing evidence, not a Drive-wide absence claim.
- **ID scope.** No numeric ID collisions across level/course were observed in the 1,960 capture and corresponding upload-path keys. That sample cannot establish global uniqueness or rule out duplicated keys across source sections or Drive sibling files. Keep level, course and source ID as the matching key. Preserve original folder IDs in a future inventory.
- **Course labels and order.** Capture prefixes supply one normalized course label candidate in each of the 21 observed level/course groups. They need source review before treating them as authoritative course titles. Use the two N3 Kanji JSON arrays as evidence for their shared lesson sequence. Preserve the raw rows and separately mark where the original numeric `sortOrder` is unavailable. Neither filename sort nor append/copy sequence establishes teaching order. Strong independent `titleEn` evidence was not found.

මෙහි “exact” යන්නෙන් අදහස් කරන්නේ **පැරණි log path සහ local lesson key එක** හරියට ගැළපෙන බවයි. Drive file ID එකක් තහවුරු කළ බව නොවේ. ගැළපුණු N1 records පහක title ගැටුම් තිබේ. තවත් joined records 1,737කට placeholder පමණක් තිබෙන නිසා ඒවායේ original Japanese title එක `null` ලෙස තැබිය යුතුය. N3 Kanji sequence එක සුරකින්න. අනෙක් courses filename order එකෙන් සකස් නොකරන්න.

## 5. Recovery rules / ප්‍රතිසාධන නීති

| Case / අවස්ථාව | Rule / භාවිත කළ යුතු නීතිය |
| --- | --- |
| **Canonical numeric name** | In a verified collection subtree, use anchored decimal basename plus MP4 extension, with the recognized level and course from ancestors. Compare the complete ID. Store the exact original filename, including leading zeros or case. Do not infer a lesson key from a bare number without trustworthy context. A verified old path-to-ID crosswalk, if recovered, can provide context when an object has moved. |
| **Raw or prefixed files** | `server.js:24–35` checks `lesson_<id>` as a substring or `_<id>.mp4` as a suffix. `collect_m3u8_urls.py:421–438` and `retry_failed.py:76–90` have title/exact-delimiter checks. These were discovery heuristics. `lesson_123` must not match `lesson_1234` in recovery. Treat extra numbers, title-only filenames, and provider-added suffixes as candidates requiring corroboration. Never equate `#01`, an apparent date, a quality label or upload order with a source ID. |
| **Multiple folders or files for a key** | Key by verified folder context and preserve Drive-issued parent ID. Different provider IDs with the same scoped filename are separate inventory observations. Mark ambiguous until corroborated by a prior ID mapping or other authorized evidence. Size/MIME can exclude entries and help review. Equal size alone does not identify the correct copy. |
| **Source key exists but titles conflict** | Keep all candidate fields with provenance. Use the dedicated title snapshot as preferred evidence over an explicit unavailable/ID placeholder. Preserve conflicting substantive titles for review. Store `titleJa` as null if none is usable or accepted. Leave `titleEn` null unless a verified English title is available. |
| **Section and sequence missing** | Keep source section ID/title and sort order null. Retain `observedSequenceIndex` separately where an ordered source snapshot actually provides the position. Do not backfill legacy order from filenames, numerically sorted IDs, log timestamps, a generated section wrapper, or the capture-list order. |
| **Unmatched or contradictory inventory** | Keep unmatched inventory objects and unmatched lesson keys separately. A source-key hit with uncertain folder, multiple candidate objects or contradictory known ID is ambiguous. Preserve the filename and parent data as observed. No auto-publish for ambiguous, unmatched or unapproved rows. |

ගැළපීමේදී folder එකෙන් level සහ course එකත්, filename එකෙන් සම්පූර්ණ ID එකත් ලබාගන්න. අංකයක් පමණක් තිබේ නම් හෝ එකම path එකට files කිහිපයක් තිබේ නම් review කරන්න. Title හෝ order සාක්ෂි නැති විට `null` තබන්න. පරණ filename substring check එක නැවත භාවිත කිරීමෙන් වැරදි පාඩමකට video එක සම්බන්ධ විය හැක.

## 6. Future authorized Drive inventory / අවසර ලද පසු Drive inventory

**This section is a strategy. No Drive connection, account credential, media URL, file download or sharing operation was used in LV-02B.1.**

1. Have the collection owner provide an existing metadata-only export, or separately authorize a scoped Drive API v3 inventory using `drive.metadata.readonly`. Start from approved folder IDs, traverse approved descendants using the parent filter and `trashed = false`, and follow pagination. For an applicable Shared Drive, explicitly scope the listing to that drive and use Shared Drive support flags. Record incomplete or denied listings as inventory gaps. [Drive metadata guide](https://developers.google.com/workspace/drive/api/guides/file-metadata) [files.list reference](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/list)
2. Request `nextPageToken,incompleteSearch,files(id,name,parents,size,mimeType,originalFilename,shortcutDetails(targetId,targetMimeType))`. Resolve parent folder names in the authorized tree so each result records folder ID, current relative path, Drive-issued file ID, exact name, original filename if populated, byte size if available, and MIME type. Provider size can arrive as a string. Treat shortcuts explicitly, with target scope verified separately. Exclude web links, tokens and owners from the working manifest. [Drive files resource](https://developers.google.com/workspace/drive/api/reference/rest/v3/files)
3. Keep the inventory access-controlled and offline for reconciliation. Store listing time, approved root and completeness so results can be reproduced. Query metadata only. Avoid `alt=media`, preview generation, legacy rclone account scripts and any sharing changes. The historical `Check-Upload-GDrive.ps1:29–35` uses `rclone size` for aggregate status. It cannot supply name, parent and Drive ID per object. The copy workers are evidence of the layout, and are unsuitable for read-only inventory.
4. Compare the authorized inventory with exact historical path joins and separately with keyed metadata that lacks log evidence. Produce counts by **exact**, **ambiguous** and **unmatched** with provenance for every outcome. A unique, canonical match can establish a current ID association when folder identity is trustworthy and no saved evidence contradicts it. Publication rights, sharing effectiveness and playback are separate verification decisions.

Drive owner අවසර දුන් පසු පමණක් metadata listing එකක් ගන්න. File නම, parent folder, Drive ID, size සහ MIME type පමණක් ප්‍රධාන inventory fields වේ. Video bytes ලබාගැනීම, sharing වෙනස් කිරීම හෝ scripts මගින් upload කිරීම මේ ක්‍රියාවලියට අවශ්‍ය නැත. Inventory එක private තබා current Drive IDs සහ පැරණි lesson keys map කරන්න.

## 7. Proposed normalized record / යෝජිත දත්ත ව්‍යුහය

A proposed reconciliation record, with separate source observations for conflicting values and separate inventory observations for multiple files. The types below are a design only. `null` means unavailable or unverified. All provider fields remain private.

| Field | Type and evidence |
| --- | --- |
| `jlptLevel`, `courseSlug`, `sourceLessonId` | Nullable level code, text and integer. Together identify a scoped source key when all are verified. Keep unresolved rows in staging. |
| `courseTitle`, `sectionId`, `sectionTitle` | Nullable text. Prefer verified source metadata. A parser-generated wrapper is recorded as provenance, not asserted as authentic section membership. |
| `originalJapaneseTitle`, `verifiedEnglishTitle` | Nullable text. Preserve original Japanese content and numbering; keep a future derived UI label separate. No English value without evidence. |
| `originalFilename` | Nullable text, exact filename at the source of this asset observation. Keep historic staged basename, current `driveFilename`, and Drive `originalFilename` as separately named observations where they differ or where the raw download name is unknown. |
| `driveFileId` | Nullable opaque provider string. Accepted only from authorized inventory or independently verified prior crosswalk. |
| `driveParentId`, `driveRelativePath`, `sizeBytes`, `mimeType` | Nullable inventory values. Raw path retained for evidence, and normalized fields used in matching only. |
| `sortOrder`, `observedSequenceIndex` | Nullable integers. Populate `sortOrder` from trusted explicit teaching order. Keep the observed snapshot position separately when recovered; record whether 0- or 1-based. |
| `metadataSource` | One or more evidence references containing artifact, line or record key, date if known, field, original value or protected pointer, and evidence type. Sensitive media URLs stay outside the reconciliation record. |
| `mappingConfidence` | `exact`, `candidate`, `ambiguous` or `unmatched`. Scope this assessment to the join at hand and record reasons. |
| `verificationStatus` | `historical_path_verified`, `inventory_pending`, `drive_id_verified` or `review_required`. Track `titleVerificationStatus` and `orderVerificationStatus` separately so a verified media ID does not imply a verified title or sequence. |

In storage, make the internal lesson ID independent of all provider identifiers. Use a unique source key scoped by source system, level, course and external lesson ID where the source verifies uniqueness. Keep section identity in provenance and flag a same-course duplicate before creating a stable key. Use a private asset crosswalk with scoped provider object identity and permit multiple historical observations per lesson. Quarantine ambiguous objects separately from the accepted mapping.

Source lesson ID, database ID සහ Drive ID වෙන වෙනම තබන්න. හමු වූ original filename එකත් Japanese title එකත් වෙනම fields වේ. Evidence නැති fields සඳහා `null` භාවිත කරන්න. Drive ID එක තහවුරු කළ පමණින් title එක හෝ order එක තහවුරු වූ බව නොසලකන්න.

## 8. Feasibility and recommendation / හැකියාව සහ නිර්දේශය

- **Ready for offline reconciliation.** The legacy scoped naming rule is verified by source, capture rows and upload logs. Use the 1,937 historical matches as a comparison set. The 148-record N3 Kanji snapshot, including 126 historical copy matches, is the strongest pilot subset for preserving order and titles.
- **Pending for complete catalogue recovery.** Seek an authorized backup/export of the missing lesson import, Drive crosswalk, per-course order and dedicated title files. Preserve the 2,015 distinct scoped local keys in staging where useful, and publish only confirmed fields and approved content. Logs supply identity evidence for many titles still missing.
- **Pending for current Drive mapping.** A metadata-only owner-provided or separately authorized inventory can recover Drive IDs for unambiguous existing objects. The number of current matches and the readiness for playback are unknown until that evidence is available.
- **Renaming is unnecessary.** Keep the Drive files and folders intact. Use the verified Drive ID for the provider reference and the stored Japanese display title for the UI. Preserve historical names and paths as evidence.

**Assessment / තක්සේරුව** — The legacy mapping mechanism is recovered and the historical path join can be reproduced offline. A complete current catalogue remains gated by the Drive inventory, missing title/order metadata and review of conflicts. Drive files කිසිවක් rename කිරීමට අවශ්‍ය නැත. මුල් files සහ application source වෙනස් කර නැත. Backend හෝ automation එකක් ක්‍රියාත්මක කර නැත.
