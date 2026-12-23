import { AppError } from "../lib/errors";
import type { MediaAccessResult, MediaOperation, ResourceRecord, UserProfile } from "../types";
import { recordAudit, recordVideoOpen } from "../repositories/memory-store";
import type { SupabaseRepository } from "../repositories/supabase";
import type { AppEnv } from "../lib/env";
import { issueSyntheticWatch, syntheticWatchLifetime } from "./synthetic-watch";
import { driveCapabilityLifetime, issueDriveCapability } from "./drive-capability";
import { assertDriveFileId } from "./drive-delivery";
import { localPrivateStorage } from "./private-storage";
import { localMediaBytes } from "./pdf-delivery";
import { driveCredentialConfigured } from "./drive-auth";
import { assertPilotAccess, isAdminPreviewUser } from "./pilot-access";

export interface MediaIssueContext {
  env: AppEnv;
  repository?: SupabaseRepository;
}

export interface MediaProvider {
  readonly name: string;
  canHandle(resource: ResourceRecord): boolean;
  issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
    user: UserProfile,
    context?: MediaIssueContext,
  ): Promise<MediaAccessResult>;
}

export class SyntheticMediaProvider implements MediaProvider {
  readonly name = "synthetic";
  canHandle(resource: ResourceRecord): boolean {
    return resource.storage_provider === "synthetic";
  }
  async issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
    user: UserProfile,
  ): Promise<MediaAccessResult> {
    const url = `/api/v1/media/synthetic/${resource.public_resource_code}?op=${operation}`;
    const watch = operation === "watch";
    return {
      allowed: true,
      provider: this.name,
      capability: watch ? {
        kind: "synthetic_watch",
        url: url + "&grant=" + issueSyntheticWatch(user.id, resource.public_resource_code),
        expiresInSeconds: syntheticWatchLifetime,
      } : { kind: "synthetic_url", url },
    };
  }
}

async function resolveDriveFileId(resource: ResourceRecord, repository?: SupabaseRepository) {
  const reference = repository
    ? await repository.privateStorage(resource.resource_id)
    : localPrivateStorage(resource.resource_id);
  const fileId = reference && typeof reference === "object" ? (reference as { file_id?: unknown }).file_id : undefined;
  return assertDriveFileId(fileId);
}

/**
 * Google Drive provider.
 * Resolves the private file identity server-side from the resource UUID.
 * Issues a short-lived capability that never includes the Drive file ID.
 * Delivery stays disabled until rights, publication and provider authorization are confirmed.
 */
export class GoogleDriveMediaProvider implements MediaProvider {
  readonly name = "google_drive";
  canHandle(resource: ResourceRecord): boolean {
    return resource.storage_provider === "google_drive";
  }
  async issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
    user: UserProfile,
    context?: MediaIssueContext,
  ): Promise<MediaAccessResult> {
    if (!context?.env.MEDIA_DELIVERY_ENABLED) {
      return {
        allowed: false,
        reason: `Google Drive access disabled for ${resource.public_resource_code}: distribution rights and secure capability issuance pending owner authorization`,
        provider: this.name,
      };
    }
    if (!driveCredentialConfigured(context.env) || !context.env.MEDIA_CAPABILITY_SECRET) {
      return {
        allowed: false,
        reason: "Google Drive delivery is unavailable until the server credential and capability secret are configured",
        provider: this.name,
      };
    }
    assertPilotAccess(user, resource, context.env);
    if (!resource.has_storage_ref) {
      return {
        allowed: false,
        reason: "Media reference is unavailable",
        provider: this.name,
      };
    }
    await resolveDriveFileId(resource, context.repository);
    const grant = await issueDriveCapability(context.env.MEDIA_CAPABILITY_SECRET, {
      userId: user.id,
      resourceId: resource.resource_id,
      code: resource.public_resource_code,
      operation,
    });
    return {
      allowed: true,
      provider: this.name,
      capability: {
        kind: "provider_reference",
        url: `/api/v1/media/drive/${resource.public_resource_code}?op=${operation}&grant=${encodeURIComponent(grant)}`,
        expiresInSeconds: driveCapabilityLifetime,
      },
    };
  }
}

export async function resolvePrivateReference(resource: ResourceRecord, repository?: SupabaseRepository) {
  return repository
    ? await repository.privateStorage(resource.resource_id)
    : localPrivateStorage(resource.resource_id);
}

export class PdfStorageProvider implements MediaProvider {
  readonly name = "pdf_storage";
  canHandle(resource: ResourceRecord, selected = "local_filesystem"): boolean {
    return resource.resource_type === "pdf" && resource.storage_provider === selected;
  }
  async issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
    user: UserProfile,
    context?: MediaIssueContext,
  ): Promise<MediaAccessResult> {
    if (!context?.env.MEDIA_DELIVERY_ENABLED) {
      return {
        allowed: false,
        reason:
          "PDF storage provider not authorized for production delivery; private filesystem paths are never exposed",
        provider: this.name,
      };
    }
    if (!context.env.MEDIA_CAPABILITY_SECRET) {
      return {
        allowed: false,
        reason: "PDF delivery is unavailable until the capability secret is configured",
        provider: this.name,
      };
    }
    assertPilotAccess(user, resource, context.env);
    const reference = await resolvePrivateReference(resource, context.repository);
    const sha256 = reference && typeof reference === "object" ? (reference as { sha256?: unknown }).sha256 : undefined;
    const fileId = reference && typeof reference === "object" ? (reference as { file_id?: unknown }).file_id : undefined;
    if (typeof sha256 !== "string" && typeof fileId !== "string") {
      return { allowed: false, reason: "Media reference is unavailable", provider: this.name };
    }
    if (typeof fileId === "string") {
      if (!driveCredentialConfigured(context.env)) {
        return { allowed: false, reason: "PDF delivery is unavailable until the server credential is configured", provider: this.name };
      }
      assertDriveFileId(fileId);
    } else if (!localMediaBytes(resource.resource_id) && context.repository) {
      return { allowed: false, reason: "PDF bytes are not available for delivery", provider: this.name };
    } else if (!localMediaBytes(resource.resource_id)) {
      return { allowed: false, reason: "PDF bytes are not available for delivery", provider: this.name };
    }
    const grant = await issueDriveCapability(context.env.MEDIA_CAPABILITY_SECRET, {
      userId: user.id,
      resourceId: resource.resource_id,
      code: resource.public_resource_code,
      operation,
    });
    return {
      allowed: true,
      provider: this.name,
      capability: {
        kind: "provider_reference",
        url: `/api/v1/media/pdf/${resource.public_resource_code}?op=${operation}&grant=${encodeURIComponent(grant)}`,
        expiresInSeconds: driveCapabilityLifetime,
      },
    };
  }
}

const providers: MediaProvider[] = [
  new SyntheticMediaProvider(),
  new GoogleDriveMediaProvider(),
  new PdfStorageProvider(),
];

export async function authorizeMediaAccess(
  user: UserProfile,
  resource: ResourceRecord,
  operation: MediaOperation,
  env: AppEnv,
  repository?: SupabaseRepository,
): Promise<MediaAccessResult> {
  // Deny-by-default checklist
  if (user.status === "banned") {
    throw new AppError("BANNED", "Account is banned", 403);
  }
  if (user.status !== "approved" && user.status !== "administrator") {
    throw new AppError("PENDING_ELIGIBILITY", "Account awaiting approval", 403);
  }
  const adminPreview = isAdminPreviewUser(user);
  if (!adminPreview) {
    if (!resource.is_published) {
      throw new AppError("NOT_PUBLISHED", "Resource is not published", 403);
    }
    if (resource.distribution_rights_status !== "verified_approved") {
      throw new AppError("RIGHTS_UNVERIFIED", "Distribution rights not verified", 403);
    }
    if (!resource.publication_eligible) {
      throw new AppError("NOT_ELIGIBLE", "Resource not publication-eligible", 403);
    }
    if (resource.review_status === "pending_review") {
      throw new AppError("ACCESS_DENIED", "Resource access denied", 403);
    }
  }
  if (operation === "watch" && resource.resource_type !== "video") {
    throw new AppError("INVALID_OPERATION", "Watch requires a video resource", 400);
  }
  if (operation === "read" && resource.resource_type !== "pdf") {
    throw new AppError("INVALID_OPERATION", "Read requires a PDF resource", 400);
  }
  if (operation === "download" && resource.download_allowed !== true) {
    throw new AppError("DOWNLOAD_NOT_ALLOWED", "Download is not permitted for this resource", 403);
  }
  if (repository && resource.storage_provider === "synthetic") {
    throw new AppError("ACCESS_DENIED", "Resource access denied", 403);
  }

  const pdf = providers.find((item) => item.name === "pdf_storage") as PdfStorageProvider;
  const provider = resource.resource_type === "pdf" && resource.storage_provider !== "synthetic"
    ? (pdf.canHandle(resource, env.PDF_STORAGE_PROVIDER || resource.storage_provider) ? pdf : undefined)
    : providers.find((item) => item.canHandle(resource));
  if (!provider) {
    throw new AppError("NO_PROVIDER", "No media provider available", 503);
  }

  const result = await provider.issueAccess(resource, operation, user, { env, repository });
  if (repository) {
    await repository.recordMedia(user.id, resource.public_resource_code, operation, result);
  } else {
    if (result.allowed && resource.resource_type === "video" && operation === "watch") {
      recordVideoOpen(
        user.id,
        resource.resource_id,
        resource.public_resource_code,
        env.REPORTING_TIMEZONE,
      );
    }
    recordAudit({
      actorUserId: user.id,
      action: `media.${operation}.${result.allowed ? "allowed" : "denied"}`,
      resource: resource.public_resource_code,
      details: { provider: provider.name, reason: result.reason || null },
      ip: null,
      userAgent: null,
    });
  }
  return result;
}

export { resolveDriveFileId };
