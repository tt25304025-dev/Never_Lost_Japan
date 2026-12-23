# Never Lost Japan — Backend API Contract

> Prepared for the UI/UX upgrade. All routes are served from the Cloudflare Worker (`apps/api`) on the same origin as the Vite SPA (`apps/web-vite`).

## 1. Authentication & Session Model

- **Provider**: Supabase Auth (Google OAuth + PKCE).
- **Transport**: `Authorization: Bearer <supabase_access_token>` header.
- **Important for Frontend**: Public-or-admin catalogue endpoints (`/api/jlpt/*`, `/api/course/*`, `/api/lesson/*`, `/api/v1/search`, `/api/v1/resource-filters`, `/api/v1/resources*`) MUST attach the `Authorization` header whenever a session exists (`optional` auth mode in `apps/web-vite/src/lib/auth.ts`), so authenticated administrators receive unpublished/preview resources while guests receive published-only resources.
- **User Roles & Statuses**:
  - `role`: `"student" | "admin"`
  - `status`: `"administrator" | "approved" | "pending_eligibility" | "authenticated" | "banned"`
  - Administrator preview requires `status === "administrator" && role === "admin"`.

## 2. Standard Error Envelope

All non-2xx JSON errors follow:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable safe message",
    "requestId": "uuid"
  }
}
```

Common codes: `VALIDATION` (400), `UNAUTHORIZED` (401), `FORBIDDEN` / `BANNED` / `PENDING_ELIGIBILITY` / `ACCESS_DENIED` / `DOWNLOAD_NOT_ALLOWED` (403), `NOT_FOUND` (404), `PAYLOAD_TOO_LARGE` (413), `RANGE_NOT_SATISFIABLE` (416), `RATE_LIMITED` (429), `MEDIA_UNAVAILABLE` / `DATABASE_UNAVAILABLE` / `AUTH_UNAVAILABLE` (503).

---

## 3. Health & Legacy Course Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ ok: true, lessons: number }` |
| `GET` | `/api/v1/health` | Public | Returns `{ ok, service, environment, authMode, resources, published, requestId }` |
| `GET` | `/api/jlpt/:level` | Optional | Lists courses for JLPT level (`N1`, `N2`, `N3`) in `courseOrder`. Returns `{ level, courses: [{ slug, title, lessonCount, videoCount, image }] }`. Admins see unpublished videos. |
| `GET` | `/api/course/:level/:courseSlug` | Optional | Returns `{ level, courseSlug, courseTitle, sections: [{ id, title, lessons: [{ lessonId, numberStr, title, displayTitle, hasVideo, sortOrder, resourceCode }] }] }`. |
| `GET` | `/api/lesson/:level/:courseSlug/:lessonId` | Optional | Returns `{ level, courseSlug, courseTitle, lessonId, title, numberStr, sectionId, sectionTitle, hasVideo, videoUrl, resourceCode, isPublished, downloadAvailable }`. |

---

## 4. Catalogue, Search & Resource Endpoints (`/api/v1`)

| Method | Path | Auth | Query / Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/levels` | Optional | — | `{ levels: [{ level, courseCount, lessonCount, videoCount }] }` |
| `GET` | `/api/v1/courses` | Optional | `?level=N1` (required) | Same as `/api/jlpt/:level` |
| `GET` | `/api/v1/courses/:id/lessons` | Optional | `?level=N1` (required) | Same as `/api/course/:level/:id` |
| `GET` | `/api/v1/resources` | Optional | `?page=1&pageSize=20&type=video\|pdf&level=N1..N5&category=...` | `Paginated<ResourceSummary>` |
| `GET` | `/api/v1/resources/:code` | Optional | — | `ResourceSummary` (404 if unpublished and caller is not admin) |
| `GET` | `/api/v1/search` | Optional | `?q=&type=&level=&category=&subcategory=&course=&page=1&pageSize=20` | `Paginated<ResourceSummary>` |
| `GET` | `/api/v1/resource-filters` | Optional | `?type=video\|pdf` | `{ categories: [{ category, subcategory }], courses: [{ slug, title, level }] }` |
| `GET` | `/api/v1/pdfs` | Optional | `?page=1&pageSize=20` | `Paginated<ResourceSummary>` |

### `ResourceSummary` Shape

```ts
{
  public_resource_code: string;
  english_title: string | null;
  japanese_title: string | null;
  resource_type: "video" | "pdf";
  jlpt_level: string | null;
  jlpt_levels: string[];
  category: string | null;
  subcategory: string | null;
  course: { slug: string; title: string | null } | null;
  is_published: boolean;
  download_available?: boolean;
  publication_eligible: boolean;
  review_status: string;
}
```

---

## 5. Account & Smart NIC Registration Endpoints

| Method | Path | Auth | Request Body | Response |
| --- | --- | --- | --- | --- |
| `GET` | `/api/v1/me` | Required | — | `{ user: AuthUser }` |
| `GET` | `/api/v1/registration` | Required | — | `{ user: AuthUser, registration: NicRegistration \| null }` |
| `POST` | `/api/v1/registration` | Required | `{ nic?: string, manualReview?: boolean, reason?: string, termsAccepted: boolean }` | `{ user, registration, autoApproved, alreadyApproved }` |

---

## 6. Media Access & Streaming Lifecycle

1. **Request Access Grant**:
   - `GET /api/v1/resources/:code/access?op=watch|read` (Requires `approved` or `administrator`)
   - `GET /api/v1/resources/:code/download` (Requires `approved` or `administrator` + `download_allowed === true`)
   - Returns `{ allowed: true, provider, capability: { kind: "provider_reference" | "synthetic_watch" | "synthetic_url", url, expiresInSeconds: 120 } }`.
2. **Stream / Range Proxy**:
   - `GET /api/v1/media/drive/:code?op=watch|download&grant=<token>`
   - `GET /api/v1/media/pdf/:code?op=read|download&grant=<token>`
   - Supports HTTP `Range: bytes=start-end` -> `206 Partial Content` with `Accept-Ranges: bytes`, `Content-Range`, `Content-Length`, `Cache-Control: private, no-store`.
   - Verifies capability HMAC, expiry (120s), resource code/ID match, and live user status (`assertApproved`) on every request.
3. **Capability Renewal**:
   - `GET /api/v1/resources/:code/capability/renew?grant=<token>` (Requires `approved` or `administrator`)
   - Renewed at `expiresInSeconds - 30` (90s) by `AccessMedia.tsx` with 1 automatic retry.

---

## 7. Administrator Endpoints (Requires `status === "administrator" && role === "admin"`)

| Method | Path | Query / Body | Response |
| --- | --- | --- | --- |
| `GET` | `/api/v1/admin/statistics` | — | `AdminStatistics` (users, DAU, registrations, resources, video opens) |
| `GET` | `/api/v1/admin/users` | `?q=&page=1&pageSize=20` | `Paginated<AuthUser>` |
| `PATCH` | `/api/v1/admin/users/:id/status` | `{ status: "approved"\|"banned"\|"pending_eligibility", reason? }` | `{ user: AuthUser }` |
| `GET` | `/api/v1/admin/registrations` | `?status=all\|pending_review\|approved\|rejected\|correction_requested&q=&page=1` | `Paginated<AdminRegistrationItem>` |
| `POST` | `/api/v1/admin/registrations/:userId/review` | `{ decision: "approve"\|"reject"\|"request_correction", reason? }` | `{ user, registration }` |
| `GET` | `/api/v1/admin/eligible-accounts` | — | `{ items: Eligible[] }` |
| `POST` | `/api/v1/admin/eligible-accounts` | `{ email, note? }` | `{ item: Eligible }` (201) |
| `DELETE` | `/api/v1/admin/eligible-accounts/:email` | — | `{ ok: true }` |
| `GET` | `/api/v1/admin/resources` | `?q=&type=&level=&category=&page=1&pageSize=20` | `Paginated<AdminResourceView>` |
| `PATCH` | `/api/v1/admin/resources/:code/publication` | `{ is_published: boolean }` | `{ resource }` |
| `POST` | `/api/v1/admin/resources/bulk-publish-videos` | — | `{ publishedCount: number }` |
| `GET` | `/api/v1/admin/audit` | `?page=1&pageSize=20` | `Paginated<AuditEvent>` |
