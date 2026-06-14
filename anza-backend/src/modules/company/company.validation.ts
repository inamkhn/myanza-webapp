import { z } from "zod";
import { CompanyType } from "@prisma/client";

const containsHtmlTag = (val?: string) => !!(val && /<[^>]+>/.test(val));
const containsScriptTag = (val?: string) =>
  !!(val && /<\s*script\b/i.test(val));

const isSafeText = (val?: string) =>
  !containsHtmlTag(val) && !containsScriptTag(val);

export const createCompanySchema = z.object({

  email: z
    .string()
    .email("Invalid email address")
    .min(1, "Email cannot be empty")
    .refine((val) => !val.match(/@(gmail|yahoo|hotmail|outlook)\.com$/i), {
      message: "Email must be a company email address, not a personal email",
    }),

  companyName: z
    .string()
    .min(1, "Company name cannot be empty")
    .refine((v) => isSafeText(v), {
      message: "Company name contains invalid characters",
    }),

  type: z.nativeEnum(CompanyType),

  location: z
    .string()
    .optional()
    .nullable()
    .refine((v) => (v == null ? true : isSafeText(v)), {
      message: "Location contains invalid characters",
    }),

  website: z.string().url("Invalid website URL").optional().nullable(),
  coverImage: z.any().optional(),
  logo: z.any().optional(),
  description: z
    .string("Description is required")
    .min(1, "Description cannot be empty")
    .max(280, "Description cannot exceed 280 characters")
    .refine((v) => isSafeText(v), {
      message: "Description contains invalid characters",
    }),
    logoCropWidth: z.number().optional().nullable(),
    logoCropHeight: z.number().optional().nullable(),
    logoCropX: z.number().optional().nullable(),
    logoCropY: z.number().optional().nullable(),
  
    coverCropWidth: z.number().optional().nullable(),
    coverCropHeight: z.number().optional().nullable(),
    coverCropX: z.number().optional().nullable(),
    coverCropY: z.number().optional().nullable(),
});

export const updateCompanySchema = z.object({
  companyName: z
    .string()
    .min(1, "Company name cannot be empty")
    .refine((v) => isSafeText(v), {
      message: "Company name contains invalid characters",
    })
    .optional(),
  type: z.nativeEnum(CompanyType).optional(),
  location: z
    .string()
    .optional()
    .nullable()
    .refine((v) => (v == null ? true : isSafeText(v)), {
      message: "Location contains invalid characters",
    }),
  website: z.string().url("Invalid website URL").optional().nullable(),
  description: z
    .string()
    .min(1, "Description cannot be empty")
    .max(280, "Description cannot exceed 280 characters")
    .refine((v) => isSafeText(v), {
      message: "Description contains invalid characters",
    })
    .optional(),
  coverImage: z.any().optional(),
  logo: z.any().optional(),
  logoCropWidth: z.number().optional().nullable(),
  logoCropHeight: z.number().optional().nullable(),
  logoCropX: z.number().optional().nullable(),
  logoCropY: z.number().optional().nullable(),
  coverCropWidth: z.number().optional().nullable(),
  coverCropHeight: z.number().optional().nullable(),
  coverCropX: z.number().optional().nullable(),
  coverCropY: z.number().optional().nullable(),
});
