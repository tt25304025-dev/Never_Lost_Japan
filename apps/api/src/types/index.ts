export type UserStatus =
  | "guest"
  | "authenticated"
  | "pending_eligibility"
  | "approved"
  | "banned"
  | "administrator";

export type UserRole = "student" | "admin";

export type ResourceType = "video" | "pdf";

export type StorageProvider =
  | "google_drive"
  | "local_filesystem"
  | "synthetic";

export type DistributionRightsStatus =
  | "unverified"
  | "unverified_local_only"
  | "verified_approved"
  | "denied";

export interface SourceLessonMeta {
  jlpt_level: string | null;
  course_slug: string | null;
  course_title: string | null;
  source_lesson_id: number | null;
  section_id: string | null;
  section_title: string | null;
  course_order: number | null;
  section_order: number | null;
  lesson_order: number | null;
  number_str: string | null;
  pdf_open_status: string | null;
  repair_on_open: boolean | null;
  open_error: string | null;
  has_open_error?: boolean;
  library_id: string | null;
  display_title: string | null;
}

export interface ResourceRecord {
  resource_id: string;
  public_resource_code: string;
  resource_type: ResourceType;
  japanese_title: string | null;
  english_title: string | null;
  search_aliases: string[];
  jlpt_level: string | null;
  jlpt_levels: string[];
  category: string | null;
  subcategory: string | null;
  course: { slug: string; title: string | null } | null;
  section: { id: string; title: string | null } | null;
  teaching_order: {
    course_order: number | null;
    section_order: number | null;
    lesson_order: number | null;
    source_order_corroborated?: boolean | null;
    source_teaching_position?: number | null;
  } | null;
  title_confidence: string;
  review_status: string;
  distribution_rights_status: string;
  publication_eligible: boolean;
  is_published: boolean;
  download_allowed?: boolean;
  storage_provider: StorageProvider | string;
  has_storage_ref: boolean;
  source_lesson: SourceLessonMeta | null;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: Exclude<UserStatus, "guest">;
  googleSub: string | null;
  createdAt: string;
  updatedAt: string;
  bannedAt: string | null;
  bannedReason: string | null;
  approvedAt: string | null;
}

export interface EligibleGoogleAccount {
  id: string;
  email: string;
  note: string | null;
  createdAt: string;
  createdBy: string | null;
}

export interface AuditEvent {
  id: string;
  actorUserId: string | null;
  action: string;
  resource: string | null;
  details: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface DailyActivityEvent {
  id: string;
  userId: string;
  eventType: string;
  occurredAt: string;
  reportingDateTokyo: string;
}

export interface VideoOpenEvent {
  id: string;
  userId: string;
  resourceId: string;
  resourceCode: string;
  occurredAt: string;
  reportingDateTokyo: string;
}

export interface AuthContext {
  user: UserProfile | null;
  requestId: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

export interface Paginated<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export type MediaOperation = "watch" | "read" | "download";

export interface MediaAccessResult {
  allowed: boolean;
  reason?: string;
  provider?: string;
  capability?: {
    kind: "synthetic_url" | "synthetic_watch" | "provider_reference";
    url?: string;
    expiresInSeconds?: number;
    /** Never includes raw private Drive IDs in public responses when rights unverified. */
    note?: string;
  };
}

export type RegistrationValidationStatus =
  | "valid"
  | "pending_review"
  | "approved"
  | "rejected"
  | "correction_requested";

export type RegistrationApprovalMethod =
  | "auto_nic"
  | "manual_admin"
  | "eligible_allowlist";

export interface NicRegistrationRecord {
  id: string;
  userId: string;
  nicLast4: string | null;
  nicFormat: "old_9" | "new_12" | "other" | null;
  validationStatus: RegistrationValidationStatus;
  validationReason: string | null;
  approvalMethod: RegistrationApprovalMethod | null;
  termsAcceptedAt: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  updatedAt: string;
}

export interface AdminRegistrationItem extends NicRegistrationRecord {
  email: string;
  fullName: string;
  userStatus: UserProfile["status"];
  userRole: UserRole;
}

export interface LearnerResourceState {
  id: string;
  userId: string;
  resourceId: string;
  resourceCode: string;
  resourceType?: ResourceType;
  isCompleted: boolean;
  completedAt: string | null;
  isBookmarked: boolean;
  bookmarkedAt: string | null;
  resumePositionSeconds: number;
  videoDurationSeconds?: number | null;
  resumePage: number;
  pdfTotalPages?: number | null;
  lastOpenedAt: string;
  updatedAt: string;
}

export interface ResourceComment {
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
}

export type BugIssueType =
  | "video_wont_play"
  | "pdf_wont_open"
  | "audio_missing"
  | "buffering"
  | "wrong_or_missing_file"
  | "unreadable_page"
  | "other";

export type BugReportStatus = "open" | "in_progress" | "resolved";

export interface TechnicalBugReport {
  id: string;
  resourceId: string;
  resourceCode: string;
  resourceTitle?: string;
  resourceType?: ResourceType;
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
}

export type SubmissionStatus = "pending_review" | "approved" | "rejected" | "published";

export type SubmissionUploadStatus = "pending_upload" | "uploaded" | "upload_failed";

export interface ResourceSubmission {
  id: string;
  userId: string;
  authorName?: string;
  resourceType: ResourceType;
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
  storageProvider: string | null;
  uploadedAt: string | null;
  status: SubmissionStatus;
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
