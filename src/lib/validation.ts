import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid identifier format.");

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required.").max(128),
});

export const tiptapDocSchema = z
  .object({
    type: z.literal("doc"),
    content: z.array(z.record(z.unknown())).optional(),
  })
  .passthrough();

export const createDocumentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Title cannot be empty.")
    .max(200, "Title must be 200 characters or fewer.")
    .optional(),
  content_json: tiptapDocSchema.optional(),
  content_html: z.string().max(2_000_000).optional(),
});

export const updateDocumentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Title cannot be empty.")
      .max(200, "Title must be 200 characters or fewer.")
      .optional(),
    content_json: tiptapDocSchema.optional(),
    content_html: z.string().max(2_000_000).optional(),
  })
  .refine(
    (data) =>
      data.title !== undefined ||
      data.content_json !== undefined ||
      data.content_html !== undefined,
    { message: "At least one field (title, content_json, or content_html) must be provided." }
  );

export const shareDocumentSchema = z.object({
  email: z.string().trim().email("Please enter a valid collaborator email.").toLowerCase(),
});
