import { Response } from "express";

export async function setCookie(res: Response, name: string, value: string, options: any) {
  res.cookie(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development",
    domain: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? ".myanza.com" : undefined,
    sameSite: process.env.NODE_ENV === "production" || process.env.NODE_ENV === "development" ? "none" : "lax",
    maxAge: options.maxAge,
    path: "/",
  });
}