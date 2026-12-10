import { AppError } from "../lib/errors";
import type { MediaAccessResult, MediaOperation, ResourceRecord, UserProfile } from "../types";
import { recordAudit, recordVideoOpen } from "../repositories/memory-store";
import type { AppEnv } from "../lib/env";

export interface MediaProvider {
  readonly name: string;
  canHandle(resource: ResourceRecord): boolean;
  issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
    user: UserProfile,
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
  ): Promise<MediaAccessResult> {
    return {
      allowed: true,
      provider: this.name,
      capability: {
        kind: "synthetic_url",
        url: `/api/v1/media/synthetic/${resource.public_resource_code}?op=${operation}`,
        expiresInSeconds: 300,
        note: "Synthetic media for local/demo use only",
      },
    };
  }
}

/**
 * Google Drive provider interface.
 * Does not change Drive sharing permissions and does not expose raw file IDs
 * unless rights are verified and the resource is published.
 */
export class GoogleDriveMediaProvider implements MediaProvider {
  readonly name = "google_drive";
  canHandle(resource: ResourceRecord): boolean {
    return resource.storage_provider === "google_drive";
  }
  async issueAccess(resource: ResourceRecord): Promise<MediaAccessResult> {
    // Real Drive playback requires verified rights + a secure proxy/capability model.
    // Keep disabled until distribution rights and storage authorization are confirmed.
    return {
      allowed: false,
      reason: `Google Drive access disabled for ${resource.public_resource_code}: distribution rights and secure capability issuance pending owner authorization`,
      provider: this.name,
    };
  }
}

export class PdfStorageProvider implements MediaProvider {
  readonly name = "pdf_storage";
  canHandle(resource: ResourceRecord): boolean {
    return (
      resource.resource_type === "pdf" &&
      (resource.storage_provider === "local_filesystem" ||
        resource.storage_provider === "synthetic")
    );
  }
  async issueAccess(
    resource: ResourceRecord,
    operation: MediaOperation,
  ): Promise<MediaAccessResult> {
    if (resource.storage_provider === "synthetic") {
      return {
        allowed: true,
        provider: this.name,
        capability: {
          kind: "synthetic_url",
          url: `/api/v1/media/synthetic/${resource.public_resource_code}?op=${operation}`,
          expiresInSeconds: 300,
          note: "Synthetic PDF placeholder",
        },
      };
    }
    return {
      allowed: false,
      reason:
        "PDF storage provider not authorized for production delivery; private filesystem paths are never exposed",
      provider: this.name,
    };
  }
}

const providers: MediaProvider[] = [
  new SyntheticMediaProvider(),
  new GoogleDriveMediaProvider(),
  new PdfStorageProvider(),
];

export function authorizeMediaAccess(
  user: UserProfile,
  resource: ResourceRecord,
  operation: MediaOperation,
  env: AppEnv,
): Promise<MediaAccessResult> {
  // Deny-by-default checklist
  if (user.status === "banned") {
    throw new AppError("BANNED", "Account is banned", 403);
  }
  if (user.status !== "approved" && user.status !== "administrator") {
    throw new AppError("PENDING_ELIGIBILITY", "Account awaiting approval", 403);
  }
  if (!resource.is_published) {
    throw new AppError("NOT_PUBLISHED", "Resource is not published", 403);
  }
  if (resource.distribution_rights_status !== "verified_approved") {
    throw new AppError("RIGHTS_UNVERIFIED", "Distribution rights not verified", 403);
  }
  if (!resource.publication_eligible) {
    throw new AppError("NOT_ELIGIBLE", "Resource not publication-eligible", 403);
  }
  if (operation === "watch" && resource.resource_type !== "video") {
    throw new AppError("INVALID_OPERATION", "Watch requires a video resource", 400);
  }
  if (
    (operation === "read" || operation === "download") &&
    resource.resource_type !== "pdf" &&
    operation !== "download"
  ) {
    // download allowed for both when published; read is PDF-oriented
  }
  if (operation === "read" && resource.resource_type !== "pdf") {
    throw new AppError("INVALID_OPERATION", "Read requires a PDF resource", 400);
  }

  const provider = providers.find((p) => p.canHandle(resource));
  if (!provider) {
    throw new AppError("NO_PROVIDER", "No media provider available", 503);
  }

  return provider.issueAccess(resource, operation, user).then((result) => {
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
    return result;
  });
}
