import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";
import type { ResourceRecord, UserProfile } from "../types";

function listed(value: string) {
  return value.split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
}

export function assertPilotAccess(user: UserProfile, resource: ResourceRecord, env: AppEnv) {
  if (resource.storage_provider === "synthetic") return;
  const codes = listed(env.MEDIA_PILOT_RESOURCE_CODES);
  if (!codes.includes(resource.public_resource_code.toLowerCase())) {
    throw new AppError("ACCESS_DENIED", "Resource access denied", 403);
  }
  if (user.status === "administrator" && user.role === "admin") return;
  const emails = listed(env.MEDIA_PILOT_ACCOUNT_EMAILS);
  if (user.status === "approved" && emails.includes(user.email.toLowerCase())) return;
  throw new AppError("ACCESS_DENIED", "Pilot access is limited to approved test accounts and the administrator", 403);
}
