import { z } from "zod";


const RESERVED_USERNAMES = [
  "admin",
  "root",
  "support",
  "api",
  "www",
  "mail",
  "login",
  "signup",
  "settings",
  "me",
  "system",
  "moderator",
  "dashboard",
  "myanza",
  "anza",
  "anzaapp",
  "anzaapp.com",
  "anzaapp.com",
];

export const registerSchema = z.object({
  name: z
    .string()
    .min(2, "Name must be at least 2 characters long")
    .max(25, "Name cannot exceed 25 characters"),

  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Username must be at least 3 characters long")
    .max(15, "Username cannot exceed 15 characters")
    .regex(/^[a-zA-Z][a-zA-Z0-9_]*$/, {
      message:
        "Username must start with a letter and can only contain letters, numbers, and underscores",
    })
    .refine((val) => !RESERVED_USERNAMES.includes(val), {
      message: "This username is reserved",
    })
    .refine((val) => !/^\d+$/.test(val), {
      message: "Username cannot contain only numbers",
    }),

  email: z
    .string()
    .email("Invalid email format")
    .min(6, "Email must be at least 6 characters long")
    .max(254, "Email cannot exceed 254 characters"),

  password: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(64, "Password cannot exceed 64 characters")
    .regex(/[A-Z]/, {
      message: "Password must contain at least one uppercase letter",
    })
    .regex(/[a-z]/, {
      message: "Password must contain at least one lowercase letter",
    })
    .regex(/[0-9]/, { message: "Password must contain at least one number" })
    .regex(/[!@#$%^&*(),.?":{}|<>]/, {
      message: "Password must contain at least one special character",
    }),
});


export const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(64, "Password cannot exceed 64 characters")
    .regex(/[A-Z]/, {
      message: "Password must contain at least one uppercase letter",
    })
    .regex(/[a-z]/, {
      message: "Password must contain at least one lowercase letter",
    })
    .regex(/[0-9]/, { message: "Password must contain at least one number" })
    .regex(/[!@#$%^&*(),.?":{}|<>]/, {
      message: "Password must contain at least one special character",
    }),
});
export const loginSchema = z.object({
  email: z
    .string()
    .email("Invalid email format")
    .min(6, "Email must be at least 6 characters long")
    .max(254, "Email cannot exceed 254 characters"),

  password: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(64, "Password cannot exceed 64 characters"),
});

export const ChangePasswordSchema = z.object({
  oldPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(64, "Password cannot exceed 64 characters")
    .regex(/[A-Z]/, {
      message: "Password must contain at least one uppercase letter",
    })
    .regex(/[a-z]/, {
      message: "Password must contain at least one lowercase letter",
    })
    .regex(/[0-9]/, { message: "Password must contain at least one number" })

    .regex(/[!@#$%^&*(),.?":{}|<>]/, {
      message: "Password must contain at least one special character",
    }),
    
});

export const changeEmailSchema = z.object({
  email: z
    .string()
    .email("Invalid email format")
    .min(6, "Email must be at least 6 characters long")
    .max(254, "Email cannot exceed 254 characters"),

  password: z
    .string()
    .min(6, "Password must be at least 6 characters long")
    .max(64, "Password cannot exceed 64 characters"),
});

export const changeEmailOtpSchema = z.object({
  email: z
    .string()
    .email("Invalid email format")
    .min(6, "Email must be at least 6 characters long")
    .max(254, "Email cannot exceed 254 characters"),
});
