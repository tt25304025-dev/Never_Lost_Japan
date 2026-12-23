const DRP_MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

export interface ClientNicHint {
  valid: boolean;
  message: string;
}

export function checkNicHint(raw: string): ClientNicHint | null {
  const trimmed = raw.trim().toUpperCase();
  if (!trimmed) return null;

  const oldMatch = /^(\d{2})(\d{3})(\d{4})([VX])$/.exec(trimmed);
  const newMatch = !oldMatch ? /^(\d{4})(\d{3})(\d{5})$/.exec(trimmed) : null;
  if (!oldMatch && !newMatch) {
    return {
      valid: false,
      message: "Enter a 9-digit NIC ending with V or X (e.g. 951234567V) or a 12-digit NIC (e.g. 199512304567).",
    };
  }

  const year = oldMatch ? 1900 + Number(oldMatch[1]) : Number(newMatch![1]);
  const dayCode = oldMatch ? Number(oldMatch[2]) : Number(newMatch![2]);
  const currentYear = new Date().getUTCFullYear();

  if (year < 1900 || year > currentYear) {
    return { valid: false, message: "The encoded birth year is outside the valid range." };
  }

  const dayOfYear = dayCode >= 1 && dayCode <= 366 ? dayCode : dayCode >= 501 && dayCode <= 866 ? dayCode - 500 : 0;
  if (!dayOfYear) {
    return { valid: false, message: "The encoded birth day is invalid for a Sri Lankan NIC." };
  }

  let remaining = dayOfYear;
  let month = 1;
  let day = 1;
  for (let i = 0; i < DRP_MONTH_DAYS.length; i++) {
    if (remaining <= DRP_MONTH_DAYS[i]) {
      month = i + 1;
      day = remaining;
      break;
    }
    remaining -= DRP_MONTH_DAYS[i];
  }

  const isLeap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  if (month === 2 && day === 29 && !isLeap) {
    return { valid: false, message: `February 29 is not a valid date in ${year}.` };
  }

  const now = new Date();
  if (
    year > now.getUTCFullYear() ||
    (year === now.getUTCFullYear() &&
      (month > now.getUTCMonth() + 1 || (month === now.getUTCMonth() + 1 && day > now.getUTCDate())))
  ) {
    return { valid: false, message: "The encoded birth date cannot be in the future." };
  }

  return { valid: true, message: "NIC format looks valid. Final verification happens on submission." };
}

export function maskNicDisplay(last4: string | null, format: string | null): string {
  if (!last4) return "Not provided";
  return format === "old_9" ? `••••••${last4}` : `••••••••${last4}`;
}

const REASON_LABELS: Record<string, string> = {
  valid: "Valid NIC",
  missing_nic: "Missing NIC",
  invalid_format: "Invalid NIC format",
  invalid_birth_year: "Invalid encoded birth year",
  invalid_birth_date: "Invalid encoded birth date",
  duplicate_nic: "Duplicate NIC (ownership conflict)",
  manual_review_requested: "Manual review requested",
  other_validation_issue: "Other validation issue",
};

export function formatValidationReason(reason: string | null): string {
  if (!reason) return "—";
  return REASON_LABELS[reason] ?? reason.replaceAll("_", " ");
}
