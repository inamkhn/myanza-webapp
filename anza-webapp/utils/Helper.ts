"use client";
import React from "react";
import moment from "moment-timezone";
import { z } from "zod";
import { Post } from "./types";

export enum CompanyType {
  INDIVIDUAL = "INDIVIDUAL",
  PRIVATE = "PRIVATE",
  PUBLIC = "PUBLIC",
}


export const getImageUrl = (url: string | null | undefined): string => {
    if (!url) return "/default-avatar.png"; // ✅ always fallback
    
    // If already a full URL, return as is
    if (url.startsWith("http://") || url.startsWith("https://")) {
      return url;
    }
    
    // If it's a base64 or blob URL, return as is
    if (url.startsWith("data:") || url.startsWith("blob:")) {
      return url;
    }
    
    // Get the base URL, with fallback to empty string or current origin
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 
                  (typeof window !== "undefined" ? window.location.origin : "") || 
                  "";
    
    // If baseUrl is empty and url doesn't start with /, return the url as is
    if (!baseUrl && !url.startsWith("/")) {
      return url;
    }
    
    // Ensure url starts with / if it doesn't already
    const normalizedUrl = url.startsWith("/") ? url : `/${url}`;
    
    // Return the full URL
    return baseUrl ? `${baseUrl}${normalizedUrl}` : normalizedUrl;
  };

  export const getSafeImageUrl = (url: string | null | undefined): string => {
    if (!url) return "";
  
    // base64 or blob (cropped/temporary)
    if (url.startsWith("data:") || url.startsWith("blob:")) {
      return url;
    }
  
    // backend uploads (prepend API host)
    if (url.startsWith("/uploads")) {
      return `${process.env.NEXT_PUBLIC_APP_URL}${url}`;
    }
  
    // already full http/https
    if (url.startsWith("http")) {
      return url;
    }
  
    // static files inside /public
    if (url.startsWith("/")) {
      return url;
    }
  
    return url;
  };

// Time formatar 
  export const formatPostTime = (createdAt: string): string => {
    try {
      // Get user's timezone dynamically
      const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  
      // Convert createdAt (string timestamp) → number
      const timestamp = parseInt(createdAt, 10);
  
      if (isNaN(timestamp)) return "";
  
      // Format into relative time in user's timezone
      return moment.tz(timestamp, userTimezone).fromNow();
    } catch (error) {
      console.error("Error formatting time:", error);
      return "";
    }
  };

  // Counter number Helper 
  export function formatCount(count: number): string {
    if (count >= 1_000_000) return (count / 1_000_000).toFixed(1) + "M";
    if (count >= 1_000) return (count / 1_000).toFixed(1) + "k";
    return count?.toString();
  }

  // Debounce Hook
   export function debounce<T extends (...args: any) => any>(func: T, delay: number) {
    let timeout: NodeJS.Timeout;
    return (...args: Parameters<T>) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func(...args), delay);
    };
  }
  



  export const createCompanySchema = z.object({
    name: z
      .string()
      .nonempty("Name cannot be empty")
      .refine((val) => val.trim() !== "", { message: "Name cannot be empty" }),
  

      displayName: z
      .string()
      .nonempty("Display name cannot be empty")
      .regex(/^\S+$/, "Display name cannot contain spaces")
      .refine((val) => val.trim() !== "", { message: "Display name cannot be empty" }),

    email: z
      .string()
      .nonempty("Email cannot be empty")
      .email("Invalid email address")
      .refine((val) => !val.match(/@(gmail|yahoo|hotmail|outlook)\.com$/i), {
        message: "Email must be a company email address",
      })
      .refine((val) => val.trim() !== "", { message: "Email cannot be empty" }),
  
    
  
    type: z.nativeEnum(CompanyType, "Company type is required"), // ✅ works
  
    location: z
      .string()
      .refine((val) => val !== null && val.trim() !== "", {
        message: "Location cannot be empty",
      }),
  
      website: z
      .string()
      .optional()
      .nullable()
      .refine((val) => !val || val.trim() !== "", {
        message: "Website cannot be empty",
      })
      .refine((val) => !val || /^https?:\/\/.+/.test(val), {
        message: "Invalid website URL",
      }),
  
    logo: z.any().refine((val) => val !== null, { message: "Logo cannot be null" }).optional(),
  
    description: z
      .string()
      .nonempty("Description cannot be empty")
      .max(280, "Description cannot exceed 280 characters")
      .refine((val) => val.trim() !== "", { message: "Description cannot be empty" }),
  });
  
  const isUrl = (s: string) =>
    s && (s.startsWith("http") || s.startsWith("www."));
  const hrefForUrl = (s: string) =>
    s.startsWith("http") ? s : `https://${s}`;

  export const highlightText = (
    text: string,
    onMentionClick?: (username: string) => void,
    onHashtagClick?: (tag: string) => void
  ): React.ReactNode[] => {
    const urlOrMentionOrHashtag =
      /(@[A-Za-z0-9_]+)|(#[A-Za-z0-9_]+)|(https?:\/\/[^\s]+)|(www\.[^\s]+)/g;
    const parts = text.split(urlOrMentionOrHashtag);

    return parts
      .filter(Boolean)
      .map((part, i) => {
        const isMention = part.startsWith("@");
        const isHashtag = part.startsWith("#");
        const isLink = isUrl(part);

        if (isMention || isHashtag) {
          return React.createElement(
            "span",
            {
              key: i,
              className:
                "text-blue-500 font-medium cursor-pointer hover:underline",
              onClick: (e: React.MouseEvent<HTMLSpanElement>) => {
                e.stopPropagation();
                if (isMention && onMentionClick) onMentionClick(part.slice(1));
                if (isHashtag && onHashtagClick) onHashtagClick(part.slice(1));
              },
            },
            part
          );
        }

        if (isLink) {
          return React.createElement(
            "a",
            {
              key: i,
              href: hrefForUrl(part),
              target: "_blank",
              rel: "noopener noreferrer",
              className:
                "text-blue-500 font-medium cursor-pointer hover:underline hover:text-blue-600",
              onClick: (e: React.MouseEvent<HTMLAnchorElement>) =>
                e.stopPropagation(),
            },
            part
          );
        }

        return React.createElement("span", { key: i }, part);
      });
  };

  export const mergePostsWithLimit = (
    existing: Post[],
    incoming: Post[],
    max = 100,
    dropCount = 20
  ): { posts: Post[]; dropped: number } => {
    let posts = [...existing, ...incoming];
    let dropped = 0;
  
    if (posts.length > max) {
      dropped = dropCount;
      posts = posts.slice(dropCount); // remove TOP 20
    }
  
    return { posts, dropped };
  };

  