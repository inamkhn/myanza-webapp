import { z } from "zod";

const emptyToNull = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? null : val;

export const safeContent = z.preprocess(
  emptyToNull,
  z
    .string()
    .max(2500, "Content cannot exceed 2500 characters")
    .refine(
      (val) => !/<\s*script\b/i.test(val),
      "Content cannot contain <script> tags",
    )
    .nullable()
    .optional(),
);

export const getSinglePost = z.object({
  slug: z.preprocess(
    (v) => (typeof v === "string" ? v.trim() : ""),
    z
      .string()
      .min(1, "Invalid slug format")
      .refine(
        (val) => !/<\s*script\b/i.test(val),
        "Invalid slug format",
      ),
  ),
});

export const createPostSchema = z.object({
  content: safeContent,
  visibility: z.enum(["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"]).optional(),
});

export const RepostSchema = z.object({
  content: safeContent,
  visibility: z.enum(["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"]).optional(),
  postId: z.string().min(1, "Post id is required"),
});

export const updatePostSchema = z
  .object({
    postId: z.string().min(1, "Post id is required"),
    content: safeContent,
    visibility: z.enum(["PUBLIC", "PRIVATE", "FOLLOWERS_ONLY"]).optional(),
    deleteImageIds: z.array(z.string().min(1)).optional(),
    filesCount: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => {
      return (
        data.content !== undefined ||
        data.visibility !== undefined ||
        (data.deleteImageIds && data.deleteImageIds.length > 0) ||
        (typeof data.filesCount === "number" && data.filesCount > 0)
      );
    },
    {
      message:
        "At least one of content, visibility, deleteImageIds, or files must be provided",
    },
  );
export const CollectionSchema = z.object({
  name: z
    .string()
    .min(1, "Collection name is required")
    .max(30, "Collection name cannot exceed 30 characters")
    .regex(
      /^(?!.*<script>).*$/i,
      "Collection name cannot contain <script> tags",
    ),
  description: z
    .string()
    .min(1, "Description is required")
    .max(150, "Description cannot exceed 150 characters")
    .regex(/^(?!.*<script>).*$/i, "Description cannot contain <script> tags"),
});
