import type { ResourceRecord, UserProfile } from "./types";
import { localDemoResources } from "./repositories/local-demo-resources";
import { seedStore } from "./repositories/memory-store";
import publishedMocks from "../fixtures/published_mocks.json";
import slimCatalogue from "../fixtures/slim_catalogue.json";

let initialized = false;

export const seedAdmin: UserProfile = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "admin@neverlost.local",
  fullName: "Synthetic Admin",
  role: "admin",
  status: "administrator",
  googleSub: "synthetic-admin",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  bannedAt: null,
  bannedReason: null,
  approvedAt: new Date(0).toISOString(),
};

export const seedStudent: UserProfile = {
  id: "00000000-0000-4000-8000-000000000002",
  email: "student@neverlost.local",
  fullName: "Synthetic Student",
  role: "student",
  status: "approved",
  googleSub: "synthetic-student",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  bannedAt: null,
  bannedReason: null,
  approvedAt: new Date(0).toISOString(),
};

export const seedPending: UserProfile = {
  id: "00000000-0000-4000-8000-000000000003",
  email: "pending@neverlost.local",
  fullName: "Pending User",
  role: "student",
  status: "pending_eligibility",
  googleSub: "synthetic-pending",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  bannedAt: null,
  bannedReason: null,
  approvedAt: null,
};

export const seedBanned: UserProfile = {
  id: "00000000-0000-4000-8000-000000000004",
  email: "banned@neverlost.local",
  fullName: "Banned User",
  role: "student",
  status: "banned",
  googleSub: "synthetic-banned",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  bannedAt: new Date(0).toISOString(),
  bannedReason: "Synthetic ban for tests",
  approvedAt: new Date(0).toISOString(),
};

const defaultUsers = [seedAdmin, seedStudent, seedPending, seedBanned];

/**
 * Worker-safe bootstrap:
 * - slim unpublished teaching-order metadata for N1–N3 browsing (DEV metadata mode)
 * - published synthetic mocks for demos / search / media tests
 * Full 2664 catalogue stays on disk for Node import scripts and heavy tests.
 */
export function ensureBootstrap() {
  if (initialized) return;
  const byId = new Map<string, ResourceRecord>();
  for (const r of slimCatalogue as ResourceRecord[]) byId.set(r.resource_id, r);
  for (const r of publishedMocks as ResourceRecord[]) byId.set(r.resource_id, r);
  for (const r of localDemoResources(publishedMocks as ResourceRecord[])) byId.set(r.resource_id, r);
  seedStore([...byId.values()], defaultUsers);
  initialized = true;
}

export function bootstrapWithResources(
  resources: ResourceRecord[],
  users: UserProfile[] = defaultUsers,
) {
  seedStore(resources, users);
  initialized = true;
}

export function resetBootstrapForTests(
  resources: ResourceRecord[],
  users?: UserProfile[],
) {
  initialized = false;
  bootstrapWithResources(resources, users ?? defaultUsers);
}
