import { z } from "zod";

// Helper: rejects <script> or any HTML-like tags
const noHTML = (val: string) => !/<\/?[^>]+>/.test(val);

export const updateUserProfileSchema = z.object({
    name: z
        .string()
        .min(2, { message: "Name must not be empty" })
        .max(50, { message: "Name cannot exceed 50 characters" })
        .regex(/^[a-zA-Z\s]+$/, {
            message: "Name can only contain letters and spaces",
        })
        .refine(noHTML, {
            message: "Name cannot contain HTML or script tags",
        }),

    bio: z
        .string()
        .max(160, { message: "Bio cannot exceed 160 characters" })
        .refine(noHTML, {
            message: "Bio cannot contain HTML or script tags",
        })
        .nullable()
        .optional(),

    location: z
        .string()
        .max(30, { message: "Location cannot exceed 30 characters" })
        .refine(noHTML, {
            message: "Location cannot contain HTML or script tags",
        })
        .nullable()
        .optional(),

    website: z
        .string()
        .url("Invalid website URL")
        .max(100, { message: "Website cannot exceed 100 characters" })
        .refine(noHTML, {
            message: "Website cannot contain HTML or script tags",
        })
        .nullable()
        .optional(),

    profileCropX: z.number().nullable().optional(),
    profileCropY: z.number().nullable().optional(),
    profileCropWidth: z.number().nullable().optional(),
    profileCropHeight: z.number().nullable().optional(),
});

export const updateCoverImageSchema = z.object({
    profileCropX: z.number().nullable().optional(),
    profileCropY: z.number().nullable().optional(),
    profileCropWidth: z.number().nullable().optional(),
    profileCropHeight: z.number().nullable().optional(),
});