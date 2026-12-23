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
