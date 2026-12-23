import { AppError } from "../lib/errors";
import type { AppEnv } from "../lib/env";

export type NicFormat = "old_9" | "new_12" | "other";
export type NicValidationReason =
  | "valid"
  | "missing_nic"
  | "invalid_format"
  | "invalid_birth_year"
  | "invalid_birth_date"
  | "duplicate_nic"
  | "other_validation_issue";

export interface NicValidationResult {
  valid: boolean;
  format: NicFormat;
  canonicalNic: string | null;
  last4: string | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
  gender: "male" | "female" | null;
  reason: NicValidationReason;
}

/**
 * Sri Lankan Department for Registration of Persons (DRP) NIC day-of-year table.
 * DRP encodes birth dates against a fixed 366-day calendar (February = 29 days).
 */
const DRP_MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

const OLD_NIC_REGEX = /^(\d{2})(\d{3})(\d{4})([VX])$/;
const NEW_NIC_REGEX = /^(\d{4})(\d{3})(\d{5})$/;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function normalizeNicInput(raw: string): string {
  return raw.trim().toUpperCase();
}

function decodeDrpDayOfYear(dayOfYear: number): { month: number; day: number } {
  let remaining = dayOfYear;
  for (let i = 0; i < DRP_MONTH_DAYS.length; i++) {
    const daysInMonth = DRP_MONTH_DAYS[i];
    if (remaining <= daysInMonth) {
      return { month: i + 1, day: remaining };
    }
    remaining -= daysInMonth;
  }
  throw new Error("Unreachable day of year");
}

/**
 * Validates a Sri Lankan NIC (9-digit + V/X or 12-digit) against DRP encoding rules.
 * Does not invent undocumented checksum rules.
 */
export function validateSriLankanNic(raw: string, now = new Date()): NicValidationResult {
  const normalized = normalizeNicInput(raw);
  if (!normalized) {
    return {
      valid: false,
      format: "other",
      canonicalNic: null,
      last4: null,
      birthYear: null,
      birthMonth: null,
      birthDay: null,
      gender: null,
      reason: "missing_nic",
    };
  }

  let format: NicFormat = "other";
  let birthYear: number;
  let dayCode: number;
  let canonicalNic: string;
  let last4: string;

  const oldMatch = OLD_NIC_REGEX.exec(normalized);
  const newMatch = !oldMatch ? NEW_NIC_REGEX.exec(normalized) : null;

  if (oldMatch) {
    format = "old_9";
    const [, yy, ddd, serial, suffix] = oldMatch;
    birthYear = 1900 + Number(yy);
    dayCode = Number(ddd);
    canonicalNic = `19${yy}${ddd}0${serial}`;
    last4 = `${serial.slice(-3)}${suffix}`;
  } else if (newMatch) {
    format = "new_12";
    const [, yyyy, ddd, serial] = newMatch;
    birthYear = Number(yyyy);
    dayCode = Number(ddd);
    canonicalNic = normalized;
    last4 = serial.slice(-4);
  } else {
    return {
      valid: false,
      format: "other",
      canonicalNic: null,
      last4: normalized.length >= 4 ? normalized.slice(-4) : null,
      birthYear: null,
      birthMonth: null,
      birthDay: null,
      gender: null,
      reason: "invalid_format",
    };
  }

  const currentYear = now.getUTCFullYear();
  if (birthYear < 1900 || birthYear > currentYear) {
    return {
      valid: false,
      format,
      canonicalNic: null,
      last4,
      birthYear,
      birthMonth: null,
      birthDay: null,
      gender: null,
      reason: "invalid_birth_year",
    };
  }

  let gender: "male" | "female";
  let dayOfYear: number;
  if (dayCode >= 1 && dayCode <= 366) {
    gender = "male";
    dayOfYear = dayCode;
  } else if (dayCode >= 501 && dayCode <= 866) {
    gender = "female";
    dayOfYear = dayCode - 500;
  } else {
    return {
      valid: false,
      format,
      canonicalNic: null,
      last4,
      birthYear,
      birthMonth: null,
      birthDay: null,
      gender: null,
      reason: "invalid_birth_date",
    };
  }

  const { month: birthMonth, day: birthDay } = decodeDrpDayOfYear(dayOfYear);

  // Feb 29 (day 60 / 560) is only valid in Gregorian leap years.
  if (birthMonth === 2 && birthDay === 29 && !isLeapYear(birthYear)) {
    return {
      valid: false,
      format,
      canonicalNic: null,
      last4,
      birthYear,
      birthMonth: null,
      birthDay: null,
      gender,
      reason: "invalid_birth_date",
    };
  }

  const currentMonth = now.getUTCMonth() + 1;
  const currentDay = now.getUTCDate();
  if (
    birthYear > currentYear ||
    (birthYear === currentYear &&
      (birthMonth > currentMonth ||
        (birthMonth === currentMonth && birthDay > currentDay)))
  ) {
    return {
      valid: false,
      format,
      canonicalNic: null,
      last4,
      birthYear,
      birthMonth,
      birthDay,
      gender,
      reason: "invalid_birth_date",
    };
  }

  return {
    valid: true,
    format,
    canonicalNic,
    last4,
    birthYear,
    birthMonth,
    birthDay,
    gender,
    reason: "valid",
  };
}

export function resolveNicFingerprintSecret(env: AppEnv): string {
  if (env.NIC_FINGERPRINT_SECRET && env.NIC_FINGERPRINT_SECRET.length >= 16) {
    return env.NIC_FINGERPRINT_SECRET;
  }
  if (env.ENVIRONMENT === "production") {
    throw new AppError(
      "CONFIG_ERROR",
      "NIC registration is temporarily unavailable",
      503,
    );
  }
  // Development / test fallback only; never used in production.
  return "neverlost-dev-test-nic-fingerprint-secret-v1";
}

export async function computeNicFingerprint(
  canonicalNic: string,
  secret: string,
): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(canonicalNic));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
