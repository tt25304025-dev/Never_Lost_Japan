import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app";
import { resetBootstrapForTests, seedAdmin, seedBanned, seedPending, seedStudent } from "../src/bootstrap";
import { getStore } from "../src/repositories/memory-store";
import {
  computeNicFingerprint,
  validateSriLankanNic,
} from "../src/services/nic";
import { resetRegistrationRateLimitForTests } from "../src/services/registration";
import type { ResourceRecord, UserProfile } from "../src/types";
import { api, testEnv } from "./helpers";
import mocks from "../fixtures/published_mocks.json";

const pendingUser2: UserProfile = {
  id: "00000000-0000-4000-8000-000000000005",
  email: "pending2@neverlost.local",
  fullName: "Pending User 2",
  role: "student",
  status: "pending_eligibility",
  googleSub: "synthetic-pending-2",
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  bannedAt: null,
  bannedReason: null,
  approvedAt: null,
};

function syntheticHeader(user: UserProfile) {
  return JSON.stringify({
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
  });
}

describe("Sri Lankan NIC validation engine", () => {
  const refDate = new Date("2026-12-23T00:00:00Z");

  it("validates old 9-digit + V/X format including lowercase and whitespace", () => {
    const v = validateSriLankanNic("  855420159v  ", refDate);
    expect(v.valid).toBe(true);
    expect(v.format).toBe("old_9");
    expect(v.birthYear).toBe(1985);
    expect(v.birthMonth).toBe(2);
    expect(v.birthDay).toBe(11);
    expect(v.gender).toBe("female");
    expect(v.canonicalNic).toBe("198554200159");
    expect(v.last4).toBe("159V");

    const x = validateSriLankanNic("921001234x", refDate);
    expect(x.valid).toBe(true);
    expect(x.format).toBe("old_9");
    expect(x.gender).toBe("male");
    expect(x.last4).toBe("234X");
  });

  it("validates new 12-digit NIC format", () => {
    const n = validateSriLankanNic("200156000123", refDate);
    expect(n.valid).toBe(false); // 2001 is NOT a leap year, day 560 -> Feb 29 invalid

    const validNew = validateSriLankanNic("200156100123", refDate);
    expect(validNew.valid).toBe(true);
    expect(validNew.format).toBe("new_12");
    expect(validNew.birthYear).toBe(2001);
    expect(validNew.birthMonth).toBe(3);
    expect(validNew.birthDay).toBe(1);
    expect(validNew.gender).toBe("female");
    expect(validNew.last4).toBe("0123");
  });

  it("handles leap year Feb 29 (day 60/560) and DRP 366-day calendar", () => {
    // 2000 is a leap year
    const leapMale = validateSriLankanNic("200006000123", refDate);
    expect(leapMale.valid).toBe(true);
    expect(leapMale.birthMonth).toBe(2);
    expect(leapMale.birthDay).toBe(29);

    const leapFemale = validateSriLankanNic("200056000123", refDate);
    expect(leapFemale.valid).toBe(true);
    expect(leapFemale.birthMonth).toBe(2);
    expect(leapFemale.birthDay).toBe(29);

    // 1999 is not a leap year: Feb 29 invalid, March 1 (061) and Dec 31 (366) valid
    expect(validateSriLankanNic("199906000123", refDate).reason).toBe("invalid_birth_date");
    expect(validateSriLankanNic("199956000123", refDate).reason).toBe("invalid_birth_date");

    const mar1 = validateSriLankanNic("199906100123", refDate);
    expect(mar1.valid).toBe(true);
    expect(mar1.birthMonth).toBe(3);
    expect(mar1.birthDay).toBe(1);

    const dec31 = validateSriLankanNic("199936600123", refDate);
    expect(dec31.valid).toBe(true);
    expect(dec31.birthMonth).toBe(12);
    expect(dec31.birthDay).toBe(31);
  });

  it("rejects invalid formats, invalid day ranges, and impossible birth years/dates", () => {
    expect(validateSriLankanNic("", refDate).reason).toBe("missing_nic");
    expect(validateSriLankanNic("951234567A", refDate).reason).toBe("invalid_format");
    expect(validateSriLankanNic("12345", refDate).reason).toBe("invalid_format");
    expect(validateSriLankanNic("199500012345", refDate).reason).toBe("invalid_birth_date");
    expect(validateSriLankanNic("199536712345", refDate).reason).toBe("invalid_birth_date");
    expect(validateSriLankanNic("199545012345", refDate).reason).toBe("invalid_birth_date");
    expect(validateSriLankanNic("199586712345", refDate).reason).toBe("invalid_birth_date");
    expect(validateSriLankanNic("189900112345", refDate).reason).toBe("invalid_birth_year");
    expect(validateSriLankanNic("209900112345", refDate).reason).toBe("invalid_birth_year");
  });

  it("computes identical HMAC-SHA256 fingerprints for equivalent old and new NICs", async () => {
    const oldRes = validateSriLankanNic("855420159v", refDate);
    const newRes = validateSriLankanNic("198554200159", refDate);
    expect(oldRes.canonicalNic).toBe(newRes.canonicalNic);

    const fp1 = await computeNicFingerprint(oldRes.canonicalNic!, "test-secret-123456");
    const fp2 = await computeNicFingerprint(newRes.canonicalNic!, "test-secret-123456");
    expect(fp1).toBe(fp2);
    expect(fp1).toHaveLength(64);
  });
});

describe("NIC registration API workflows", () => {
  beforeEach(() => {
    resetBootstrapForTests(mocks as ResourceRecord[], [
      { ...seedAdmin },
      { ...seedStudent },
      { ...seedPending },
      { ...seedBanned },
      { ...pendingUser2 },
    ]);
    resetRegistrationRateLimitForTests();
  });

  it("auto-approves valid unique NIC and grants media access", async () => {
    const app = createApp();
    const { res, json } = await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedPending) },
      body: JSON.stringify({ nic: "951234567v", termsAccepted: true }),
    });
    expect(res.status).toBe(200);
    const body = json as { autoApproved: boolean; user: UserProfile; registration: Record<string, unknown> };
    expect(body.autoApproved).toBe(true);
    expect(body.user.status).toBe("approved");
    expect(body.registration.validationStatus).toBe("approved");
    expect(body.registration.approvalMethod).toBe("auto_nic");
    expect(body.registration.nicLast4).toBe("567V");
    expect(JSON.stringify(body)).not.toContain("951234567");
    expect(JSON.stringify(body)).not.toContain("nic_fingerprint");

    // Now approved user can access protected media
    const access = await api(app, "/api/v1/resources/MOCK-VID-001/access?op=watch", {
      headers: { "X-Test-User": syntheticHeader(seedPending) },
    });
    expect(access.res.status).toBe(200);
  });

  it("does not require NIC again for returning approved users", async () => {
    const app = createApp();
    const { res, json } = await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedStudent) },
      body: JSON.stringify({ nic: "", termsAccepted: false }),
    });
    expect(res.status).toBe(200);
    expect((json as { alreadyApproved: boolean }).alreadyApproved).toBe(true);
  });

  it("blocks banned users from registering", async () => {
    const app = createApp();
    const { res } = await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedBanned) },
      body: JSON.stringify({ nic: "951234567V", termsAccepted: true }),
    });
    expect(res.status).toBe(403);
    expect(getStore().users.get(seedBanned.id)?.status).toBe("banned");
  });

  it("sends invalid NICs to manual review and keeps media access denied", async () => {
    const app = createApp();
    const { res, json } = await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedPending) },
      body: JSON.stringify({ nic: "199906000123", termsAccepted: true }),
    });
    expect(res.status).toBe(200);
    const body = json as { autoApproved: boolean; user: UserProfile; registration: { validationStatus: string; validationReason: string } };
    expect(body.autoApproved).toBe(false);
    expect(body.user.status).toBe("pending_eligibility");
    expect(body.registration.validationStatus).toBe("pending_review");
    expect(body.registration.validationReason).toBe("invalid_birth_date");

    const media = await api(app, "/api/v1/resources/MOCK-VID-001/access?op=watch", {
      headers: { "X-Test-User": syntheticHeader(seedPending) },
    });
    expect(media.res.status).toBe(403);
  });

  it("prevents duplicate NIC across old and new equivalents and concurrent submissions", async () => {
    const app = createApp();
    const [r1, r2] = await Promise.all([
      api(app, "/api/v1/registration", {
        method: "POST",
        headers: { "X-Test-User": syntheticHeader(seedPending) },
        body: JSON.stringify({ nic: "855420159V", termsAccepted: true }),
      }),
      api(app, "/api/v1/registration", {
        method: "POST",
        headers: { "X-Test-User": syntheticHeader(pendingUser2) },
        body: JSON.stringify({ nic: "198554200159", termsAccepted: true }),
      }),
    ]);

    expect(r1.res.status).toBe(200);
    expect(r2.res.status).toBe(200);
    const b1 = r1.json as { autoApproved: boolean; registration: { validationReason: string } };
    const b2 = r2.json as { autoApproved: boolean; registration: { validationReason: string } };
    expect([b1.autoApproved, b2.autoApproved].filter(Boolean)).toHaveLength(1);
    const failed = b1.autoApproved ? b2 : b1;
    expect(failed.registration.validationReason).toBe("duplicate_nic");

    // Admin cannot approve duplicate NIC without resolving ownership conflict
    const duplicateUserId = b1.autoApproved ? pendingUser2.id : seedPending.id;
    const approveDup = await api(app, `/api/v1/admin/registrations/${duplicateUserId}/review`, {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedAdmin) },
      body: JSON.stringify({ decision: "approve" }),
    });
    expect(approveDup.res.status).toBe(400);
  });

  it("supports admin review (approve / reject / request_correction) and blocks unauthorized callers", async () => {
    const app = createApp();
    await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedPending) },
      body: JSON.stringify({ nic: "", manualReview: true, reason: "Overseas student", termsAccepted: true }),
    });

    // Non-admin blocked
    const unauth = await api(app, "/api/v1/admin/registrations", {
      headers: { "X-Test-User": syntheticHeader(seedStudent) },
    });
    expect(unauth.res.status).toBe(403);

    // Admin lists registrations without raw NIC / fingerprint leakage
    const list = await api(app, "/api/v1/admin/registrations?status=pending_review", {
      headers: { "X-Test-User": syntheticHeader(seedAdmin) },
    });
    expect(list.res.status).toBe(200);
    expect(JSON.stringify(list.json)).not.toContain("nic_fingerprint");

    // Admin approves
    const approve = await api(app, `/api/v1/admin/registrations/${seedPending.id}/review`, {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedAdmin) },
      body: JSON.stringify({ decision: "approve", reason: "Verified manually" }),
    });
    expect(approve.res.status).toBe(200);
    expect((approve.json as { user: UserProfile }).user.status).toBe("approved");

    // Admin can reject another user
    await api(app, "/api/v1/registration", {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(pendingUser2) },
      body: JSON.stringify({ nic: "INVALID", termsAccepted: true }),
    });
    const reject = await api(app, `/api/v1/admin/registrations/${pendingUser2.id}/review`, {
      method: "POST",
      headers: { "X-Test-User": syntheticHeader(seedAdmin) },
      body: JSON.stringify({ decision: "reject", reason: "Invalid details" }),
    });
    expect(reject.res.status).toBe(200);
    expect((reject.json as { registration: { validationStatus: string } }).registration.validationStatus).toBe("rejected");
  });

  it("rate limits repeated registration attempts", async () => {
    const app = createApp();
    let lastStatus = 200;
    for (let i = 0; i < 9; i++) {
      const { res } = await api(app, "/api/v1/registration", {
        method: "POST",
        headers: { "X-Test-User": syntheticHeader(seedPending) },
        body: JSON.stringify({ nic: "INVALID", termsAccepted: true }),
        env: testEnv(),
      });
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });
});
