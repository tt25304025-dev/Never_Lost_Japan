import type { AppEnv } from "../lib/env";

export interface UploadInitResult {
  uploadUrl: string;
  method: "PUT";
  storageProvider: string;
  storageKey: string;
  expiresInSeconds: number;
}

export interface UploadVerifyResult {
  exists: boolean;
  sizeBytes?: number;
}

export interface StoredUploadObject {
  bytes: Uint8Array;
  mimeType: string;
  sizeBytes: number;
}

export interface UploadStorageAdapter {
  readonly providerName: string;
  isAvailable(): boolean;
  initUpload(input: {
    submissionId: string;
    userId: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<UploadInitResult>;
  putObject?(storageKey: string, bytes: Uint8Array, mimeType: string): Promise<{ sizeBytes: number }>;
  verifyObject(storageKey: string): Promise<UploadVerifyResult>;
  readObject?(storageKey: string): Promise<StoredUploadObject | null>;
  deleteObject?(storageKey: string): Promise<void>;
}

const localObjects = new Map<string, StoredUploadObject>();

function sanitizeFilename(name: string): string {
  const base = name.replace(/^.*[\\/]/, "").replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "upload.bin";
}

export function buildSubmissionStorageKey(userId: string, submissionId: string, filename: string): string {
  return `submissions/${userId}/${submissionId}/${sanitizeFilename(filename)}`;
}

class LocalTestUploadStorage implements UploadStorageAdapter {
  readonly providerName = "local_test_storage";

  isAvailable(): boolean {
    return true;
  }

  async initUpload(input: {
    submissionId: string;
    userId: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
  }): Promise<UploadInitResult> {
    const storageKey = buildSubmissionStorageKey(input.userId, input.submissionId, input.filename);
    return {
      uploadUrl: `/api/v1/submissions/${encodeURIComponent(input.submissionId)}/upload`,
      method: "PUT",
      storageProvider: this.providerName,
      storageKey,
      expiresInSeconds: 900,
    };
  }

  async putObject(storageKey: string, bytes: Uint8Array, mimeType: string): Promise<{ sizeBytes: number }> {
    localObjects.set(storageKey, {
      bytes: new Uint8Array(bytes),
      mimeType,
      sizeBytes: bytes.byteLength,
    });
    return { sizeBytes: bytes.byteLength };
  }

  async verifyObject(storageKey: string): Promise<UploadVerifyResult> {
    const obj = localObjects.get(storageKey);
    if (!obj) return { exists: false };
    return { exists: true, sizeBytes: obj.sizeBytes };
  }

  async readObject(storageKey: string): Promise<StoredUploadObject | null> {
    return localObjects.get(storageKey) ?? null;
  }

  async deleteObject(storageKey: string): Promise<void> {
    localObjects.delete(storageKey);
  }
}

class UnconfiguredProductionUploadStorage implements UploadStorageAdapter {
  readonly providerName = "unconfigured";

  isAvailable(): boolean {
    return false;
  }

  async initUpload(): Promise<UploadInitResult> {
    throw new Error("Writable upload storage is not configured");
  }

  async verifyObject(): Promise<UploadVerifyResult> {
    return { exists: false };
  }
}

export function getUploadStorage(env: AppEnv): UploadStorageAdapter {
  if (env.ENVIRONMENT !== "production") {
    return new LocalTestUploadStorage();
  }
  return new UnconfiguredProductionUploadStorage();
}

export function resetLocalUploadStorageForTests(): void {
  localObjects.clear();
}
