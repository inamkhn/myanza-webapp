"use server";
import { cookies } from "next/headers";

export async function clearAuthCookies() {
  const cookieStore = await cookies();

  cookieStore.delete("access-token");
  cookieStore.delete("refresh-token");
}

export async function setUnauthorizedFlag() {
  const cookieStore = await cookies();
  cookieStore.set("authStatus", "unauthorized", {
    path: "/",
    maxAge: 60, // Expires in 60 seconds
  });
}
