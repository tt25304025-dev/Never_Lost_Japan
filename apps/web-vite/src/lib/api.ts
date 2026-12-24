
import { apiUrl, request, type AuthUser } from "./auth";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

async function checked(response: Response) {
  if (response.ok) return response;
  const payload = await response.json().catch(() => null);
  const code = payload?.error?.code ?? "REQUEST_FAILED";
  const messages: Record<number, string> = {
    400: "Check the supplied values and try again.",
    401: "Sign in to continue. Your session may have expired.",
    403: "You do not have access to this page or resource.",
    404: "This page or resource could not be found.",
    429: "Too many requests. Wait a moment and try again.",
  };
  const detail = response.status === 400 && code !== "VALIDATION" ? payload?.error?.message : undefined;
  throw new ApiError(response.status, code, detail ?? messages[response.status] ?? "The service is temporarily unavailable.");
}

async function api<T>(path: string, init?: RequestInit, authenticated: boolean | "optional" = false): Promise<T> {
  return (await checked(await request(path, init, authenticated))).json() as Promise<T>;
}

function query(path: string, filters: Record<string, string | number | undefined>) {
  const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v !== undefined && v !== "")
    .map(([key, value]) => [key, String(value)]));
  return params.size ? path + "?" + params.toString() : path;
}
const v1 = "/api/v1";
const key = encodeURIComponent;

export type JlptCourse = { slug: string; title: string; lessonCount: number; videoCount: number; image: string };
export type JlptLevelResponse = { level: string; courses: JlptCourse[] };
export type CourseLesson = {
  lessonId: number; numberStr: string; title: string; displayTitle: string; hasVideo: boolean;
  sortOrder: number; resourceCode: string;
};
export type CourseSection = { id: string; title: string; lessons: CourseLesson[] };
export type CourseResponse = { level: string; courseSlug: string; courseTitle: string; sections: CourseSection[] };
export type LessonResponse = {
  level: string; courseSlug: string; courseTitle: string; lessonId: number; title: string;
  numberStr: string; sectionId: string; sectionTitle: string; hasVideo: boolean; resourceCode: string; isPublished: boolean; downloadAvailable?: boolean;
};
export type ResourceSummary = {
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
  repair_on_open?: boolean;
  has_open_error?: boolean;
  pdf_open_status?: string;
};
export const resourceTitle = (r: ResourceSummary) => r.japanese_title || r.english_title || r.public_resource_code;
export type Paginated<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };
export type Filters = {
  q?: string; type?: string; level?: string; category?: string; subcategory?: string; course?: string;
  page?: number; pageSize?: number;
};
export type Facets = {
  categories: { category: string; subcategory: string | null }[];
  courses: { slug: string; title: string | null; level: string | null }[];
};
export type AdminStatistics = {
  totalUsers: number; dailyActiveUsers: number; authorizedVideoOpensToday: number; authorizedVideoOpensTotal: number;
  pendingUsers: number; approvedUsers: number; bannedUsers: number;
  registrations?: {
    total: number;
    autoApproved: number;
    manualApproved: number;
    pendingReview: number;
    rejected: number;
    correctionRequested: number;
  };
  resources: { total: number; published: number; videos: number; pdfs: number };
};
export type NicRegistration = {
  id: string;
  userId: string;
  nicLast4: string | null;
  nicFormat: "old_9" | "new_12" | "other" | null;
  validationStatus: "valid" | "pending_review" | "approved" | "rejected" | "correction_requested";
  validationReason: string | null;
  approvalMethod: "auto_nic" | "manual_admin" | "eligible_allowlist" | null;
  termsAcceptedAt: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  updatedAt: string;
};
export type AdminRegistrationItem = NicRegistration & {
  email: string;
  fullName: string;
  userStatus: AuthUser["status"];
  userRole: AuthUser["role"];
};
type Eligible = { id: string; email: string; note: string | null; createdAt: string };
type Audit = { id: string; action: string; resource: string | null; createdAt: string };

export const fetchJlptLevel = (level: string, signal?: AbortSignal) =>
  api<JlptLevelResponse>("/api/jlpt/" + key(level), { signal }, "optional");
export const fetchCourse = (level: string, slug: string, signal?: AbortSignal) =>
  api<CourseResponse>("/api/course/" + key(level) + "/" + key(slug), { signal }, "optional");
export const fetchLesson = (level: string, slug: string, id: number, signal?: AbortSignal) =>
  api<LessonResponse>("/api/lesson/" + key(level) + "/" + key(slug) + "/" + id, { signal }, "optional");
export const searchResources = (filters: Filters, signal?: AbortSignal) =>
  api<Paginated<ResourceSummary>>(query(v1 + "/search", filters), { signal }, "optional");
export const fetchFacets = (type?: string, signal?: AbortSignal) =>
  api<Facets>(query(v1 + "/resource-filters", { type }), { signal }, "optional");
export const fetchResource = (code: string, signal?: AbortSignal) =>
  api<ResourceSummary>(v1 + "/resources/" + key(code), { signal }, "optional");
export const fetchCurrentUser = async (signal?: AbortSignal) => {
  try { return (await api<{ user: AuthUser }>(v1 + "/me", { signal }, true)).user; }
  catch (err) { if (err instanceof ApiError && err.status === 401) return null; throw err; }
};
export const fetchMyRegistration = (signal?: AbortSignal) =>
  api<{ user: AuthUser; registration: NicRegistration | null }>(v1 + "/registration", { signal }, true);
export const submitRegistration = (body: { nic?: string; manualReview?: boolean; reason?: string; termsAccepted: boolean }) =>
  api<{ user: AuthUser; registration: NicRegistration | null; autoApproved: boolean; alreadyApproved: boolean }>(
    v1 + "/registration",
    { method: "POST", body: JSON.stringify(body) },
    true,
  );

export const admin = {
  statistics: (signal?: AbortSignal) => api<AdminStatistics>(v1 + "/admin/statistics", { signal }, true),
  users: (q: string, page: number, signal?: AbortSignal) => api<Paginated<AuthUser>>(query(v1 + "/admin/users", { q, page }), { signal }, true),
  status: (id: string, status: string) => api(v1 + "/admin/users/" + key(id) + "/status", { method: "PATCH", body: JSON.stringify({ status }) }, true),
  registrations: (status: string, q: string, page: number, signal?: AbortSignal) =>
    api<Paginated<AdminRegistrationItem>>(query(v1 + "/admin/registrations", { status: status === "all" ? undefined : status, q, page }), { signal }, true),
  reviewRegistration: (userId: string, decision: "approve" | "reject" | "request_correction", reason?: string) =>
    api<{ user: AuthUser; registration: NicRegistration }>(v1 + "/admin/registrations/" + key(userId) + "/review", {
      method: "POST",
      body: JSON.stringify({ decision, reason }),
    }, true),
  eligible: (signal?: AbortSignal) => api<{ items: Eligible[] }>(v1 + "/admin/eligible-accounts", { signal }, true),
  allow: (email: string, note: string) => api(v1 + "/admin/eligible-accounts", { method: "POST", body: JSON.stringify({ email, note }) }, true),
  remove: (email: string) => api(v1 + "/admin/eligible-accounts/" + key(email), { method: "DELETE" }, true),
  resources: (q: string, page: number, signal?: AbortSignal) => api<Paginated<ResourceSummary>>(query(v1 + "/admin/resources", { q, page }), { signal }, true),
  publish: (code: string, is_published: boolean) => api(v1 + "/admin/resources/" + key(code) + "/publication", { method: "PATCH", body: JSON.stringify({ is_published }) }, true),
  bulkPublishVideos: () => api<{ publishedCount: number }>(v1 + "/admin/resources/bulk-publish-videos", { method: "POST" }, true),
  audit: (page: number, signal?: AbortSignal) => api<Paginated<Audit>>(query(v1 + "/admin/audit", { page }), { signal }, true),
};

export async function mediaSource(code: string, operation: "watch" | "read" | "download", signal?: AbortSignal) {
  const path = v1 + "/resources/" + key(code);
  const grant = await api<{ allowed: boolean; capability?: { kind: string; url?: string; expiresInSeconds?: number } }>(
    operation === "download" ? path + "/download" : query(path + "/access", { op: operation }), { signal }, true,
  );
  if (!grant.allowed || !grant.capability?.url) throw new Error("Media is currently unavailable.");
  const url = apiUrl(grant.capability.url);
  if (url.username || url.password || (url.protocol !== "https:" && url.origin !== apiUrl("/").origin)) {
    throw new Error("The media address could not be verified.");
  }
  if (grant.capability.kind !== "synthetic_url") {
    return { url: url.href, expiresInSeconds: grant.capability.expiresInSeconds ?? 0, release() {} };
  }
  const blob = await (await checked(await request(url.href, { signal }, true))).blob();
  const objectUrl = URL.createObjectURL(blob);
  return { url: objectUrl, expiresInSeconds: 0, release: () => URL.revokeObjectURL(objectUrl) };
}

export async function renewMediaSource(
  code: string,
  currentUrl: string,
  signal?: AbortSignal,
  operation: "watch" | "read" = "watch",
) {
  const grant = new URL(currentUrl, apiUrl("/").origin).searchParams.get("grant");
  if (!grant) return mediaSource(code, operation, signal);
  const renewed = await api<{ allowed: boolean; capability?: { url?: string; expiresInSeconds?: number } }>(
    query(v1 + "/resources/" + key(code) + "/capability/renew", { grant }), { signal }, true,
  );
  if (!renewed.allowed || !renewed.capability?.url) throw new Error("Media is currently unavailable.");
  const url = apiUrl(renewed.capability.url);
  if (url.username || url.password || (url.protocol !== "https:" && url.origin !== apiUrl("/").origin)) {
    throw new Error("The media address could not be verified.");
  }
  return { url: url.href, expiresInSeconds: renewed.capability.expiresInSeconds ?? 0, release() {} };
}

export type LearnerResourceState = {
  id: string;
  userId: string;
  resourceId: string;
  resourceCode: string;
  isCompleted: boolean;
  completedAt: string | null;
  isBookmarked: boolean;
  bookmarkedAt: string | null;
  resumePositionSeconds: number;
  resumePage: number;
  lastOpenedAt: string;
  updatedAt: string;
};

export type ContinueLearningResponse = {
  items: Array<{ state: LearnerResourceState; resource: ResourceSummary }>;
  recent: ResourceSummary[];
};

export type ResourceComment = {
  id: string;
  resourceId: string;
  resourceCode: string;
  userId: string;
  authorName: string;
  parentId: string | null;
  body: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
  replies?: ResourceComment[];
};

export type BugIssueType =
  | "video_wont_play"
  | "pdf_wont_open"
  | "audio_missing"
  | "buffering"
  | "wrong_or_missing_file"
  | "unreadable_page"
  | "other";

export type BugReportStatus = "open" | "in_progress" | "resolved";

export type TechnicalBugReport = {
  id: string;
  resourceId: string;
  resourceCode: string;
  resourceTitle?: string;
  resourceType?: "video" | "pdf";
  resourceLevel?: string | null;
  userId: string;
  issueType: BugIssueType;
  details: string;
  playbackTimeSeconds: number | null;
  pdfPage: number | null;
  status: BugReportStatus;
  adminNote: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SubmissionStatus = "pending_review" | "approved" | "rejected" | "published";
export type SubmissionUploadStatus = "pending_upload" | "uploaded" | "upload_failed";

export type ResourceSubmission = {
  id: string;
  userId: string;
  authorName?: string;
  resourceType: "video" | "pdf";
  title: string;
  jlptLevel: "N1" | "N2" | "N3" | "N4" | "N5" | "other";
  collectionName: string | null;
  subjectName: string | null;
  description: string | null;
  sourceRights: string;
  permissionConfirmed: boolean;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  uploadStatus: SubmissionUploadStatus;
  storageProvider?: string | null;
  uploadedAt?: string | null;
  status: SubmissionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LearningProgressResponse = {
  totalCompleted: number;
  byLevel: Array<{ level: string; total: number; completed: number; videos: number; pdfs: number }>;
  bySubject: Array<{
    level: string;
    collectionSlug: string;
    collectionTitle: string;
    subjectId: string;
    subjectTitle: string;
    total: number;
    completed: number;
    nextResourceCode: string | null;
  }>;
  states: Array<{
    resourceCode: string;
    isCompleted: boolean;
    isBookmarked: boolean;
    resumePositionSeconds: number;
    resumePage: number;
    lastOpenedAt: string;
  }>;
};

export const learner = {
  updateName: (fullName: string) =>
    api<{ user: AuthUser }>(v1 + "/me", { method: "PATCH", body: JSON.stringify({ fullName }) }, true),
  continueLearning: (signal?: AbortSignal) =>
    api<ContinueLearningResponse>(v1 + "/learner/continue", { signal }, "optional"),
  getState: (code: string, signal?: AbortSignal) =>
    api<{ state: LearnerResourceState | null }>(v1 + "/learner/resources/" + key(code) + "/state", { signal }, true),
  saveState: (
    code: string,
    patch: {
      isCompleted?: boolean;
      isBookmarked?: boolean;
      resumePositionSeconds?: number;
      resumePage?: number;
      touchOpened?: boolean;
      clientUpdatedAt?: string;
    },
  ) =>
    api<{ state: LearnerResourceState }>(
      v1 + "/learner/resources/" + key(code) + "/state",
      { method: "PUT", body: JSON.stringify(patch) },
      true,
    ),
  history: (page = 1, pageSize = 30, signal?: AbortSignal) =>
    api<Paginated<{ state: LearnerResourceState; resource: ResourceSummary }>>(
      query(v1 + "/learner/history", { page, pageSize }),
      { signal },
      true,
    ),
  bookmarks: (type?: "video" | "pdf", page = 1, pageSize = 30, signal?: AbortSignal) =>
    api<Paginated<{ state: LearnerResourceState; resource: ResourceSummary }>>(
      query(v1 + "/learner/bookmarks", { type, page, pageSize }),
      { signal },
      true,
    ),
  progress: (signal?: AbortSignal) =>
    api<LearningProgressResponse>(v1 + "/learner/progress", { signal }, true),
  myComments: (page = 1, pageSize = 20, signal?: AbortSignal) =>
    api<Paginated<{ comment: ResourceComment; resource: ResourceSummary }>>(
      query(v1 + "/learner/comments", { page, pageSize }),
      { signal },
      true,
    ),
  comments: (code: string, page = 1, pageSize = 20, signal?: AbortSignal) =>
    api<Paginated<ResourceComment>>(
      query(v1 + "/resources/" + key(code) + "/comments", { page, pageSize }),
      { signal },
      true,
    ),
  postComment: (code: string, body: string, parentId?: string | null) =>
    api<{ comment: ResourceComment }>(
      v1 + "/resources/" + key(code) + "/comments",
      { method: "POST", body: JSON.stringify({ body, parentId }) },
      true,
    ),
  editComment: (id: string, body: string) =>
    api<{ comment: ResourceComment }>(
      v1 + "/comments/" + key(id),
      { method: "PATCH", body: JSON.stringify({ body }) },
      true,
    ),
  deleteComment: (id: string) =>
    api<{ ok: boolean }>(v1 + "/comments/" + key(id), { method: "DELETE" }, true),
  reportBug: (
    code: string,
    payload: { issueType: BugIssueType; details: string; playbackTimeSeconds?: number | null; pdfPage?: number | null },
  ) =>
    api<{ report: TechnicalBugReport }>(
      v1 + "/resources/" + key(code) + "/bug-reports",
      { method: "POST", body: JSON.stringify(payload) },
      true,
    ),
  uploadCapabilities: (signal?: AbortSignal) =>
    api<{ available: boolean; provider: string; maxVideoBytes: number; maxPdfBytes: number }>(
      v1 + "/submissions/capabilities",
      { signal },
      true,
    ),
  submitResource: (payload: {
    resourceType: "video" | "pdf";
    title: string;
    jlptLevel: "N1" | "N2" | "N3" | "N4" | "N5" | "other";
    collectionName?: string | null;
    subjectName?: string | null;
    description?: string | null;
    sourceRights: string;
    permissionConfirmed: boolean;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }) =>
    api<{ submission: ResourceSubmission }>(
      v1 + "/submissions",
      { method: "POST", body: JSON.stringify(payload) },
      true,
    ),
  initSubmissionUpload: (id: string) =>
    api<{ uploadUrl: string; method: "PUT"; storageProvider: string; expiresInSeconds: number }>(
      v1 + "/submissions/" + key(id) + "/upload-init",
      { method: "POST" },
      true,
    ),
  uploadSubmissionFile: async (
    uploadUrl: string,
    file: File,
    signal?: AbortSignal,
  ) => {
    const res = await checked(
      await request(
        uploadUrl,
        {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
          signal,
        },
        true,
      ),
    );
    return res.json() as Promise<{ ok: boolean; sizeBytes: number }>;
  },
  completeSubmissionUpload: (id: string) =>
    api<{ submission: ResourceSubmission }>(
      v1 + "/submissions/" + key(id) + "/upload-complete",
      { method: "POST" },
      true,
    ),
  cancelSubmission: (id: string) =>
    api<{ ok: boolean }>(v1 + "/submissions/" + key(id), { method: "DELETE" }, true),
  mySubmissions: (page = 1, pageSize = 20, signal?: AbortSignal) =>
    api<Paginated<ResourceSubmission>>(
      query(v1 + "/learner/submissions", { page, pageSize }),
      { signal },
      true,
    ),
};

export const adminExtra = {
  bugReports: (status: string, page = 1, pageSize = 20, signal?: AbortSignal, issueType?: string) =>
    api<Paginated<TechnicalBugReport>>(
      query(v1 + "/admin/bug-reports", {
        status: status === "all" ? undefined : status,
        issueType: issueType && issueType !== "all" ? issueType : undefined,
        page,
        pageSize,
      }),
      { signal },
      true,
    ),
  updateBugReport: (id: string, status: BugReportStatus, adminNote?: string | null) =>
    api<{ report: TechnicalBugReport }>(
      v1 + "/admin/bug-reports/" + key(id),
      { method: "PATCH", body: JSON.stringify({ status, adminNote }) },
      true,
    ),
  submissions: (status: string, page = 1, pageSize = 20, signal?: AbortSignal) =>
    api<Paginated<ResourceSubmission>>(
      query(v1 + "/admin/submissions", { status: status === "all" ? undefined : status, page, pageSize }),
      { signal },
      true,
    ),
  reviewSubmission: (id: string, decision: "approve" | "reject", reviewNote?: string | null) =>
    api<{ submission: ResourceSubmission }>(
      v1 + "/admin/submissions/" + key(id) + "/review",
      { method: "POST", body: JSON.stringify({ decision, reviewNote }) },
      true,
    ),
  fetchSubmissionPreviewUrl: async (id: string, signal?: AbortSignal) => {
    const res = await checked(
      await request(v1 + "/admin/submissions/" + key(id) + "/preview", { signal }, true),
    );
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    return { url, release: () => URL.revokeObjectURL(url) };
  },
};
