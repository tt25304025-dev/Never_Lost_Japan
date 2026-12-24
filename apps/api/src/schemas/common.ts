import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(1000000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const searchQuerySchema = paginationSchema.extend({
  q: z.string().max(200).default(""),
  type: z.enum(["video", "pdf"]).optional(),
  level: z.enum(["N1", "N2", "N3", "N4", "N5", "other"]).optional(),
  category: z.string().max(100).optional(),
  subcategory: z.string().max(100).optional(),
  course: z.string().max(100).optional(),
});

export const userStatusSchema = z.object({
  status: z.enum(["approved", "banned", "pending_eligibility"]),
  reason: z.string().max(500).optional(),
});

export const eligibleAccountSchema = z.object({
  email: z.string().email().max(320),
  note: z.string().max(500).nullable().optional(),
});

export const publicationSchema = z.object({
  is_published: z.boolean(),
});

export const nicRegistrationSchema = z.object({
  nic: z.string().max(40).optional().default(""),
  manualReview: z.boolean().optional().default(false),
  reason: z.string().max(500).optional(),
  termsAccepted: z.boolean(),
});

export const registrationReviewSchema = z.object({
  decision: z.enum(["approve", "reject", "request_correction"]),
  reason: z.string().max(500).optional(),
});
