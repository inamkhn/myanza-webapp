import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Public routes that don't require authentication (middleware allows through; pages can check auth client-side)
const publicRoutes = [
  "/",
  "/login",
  "/create-account",
  "/find-account",
  "/reset",
  "/new-password",
  "/verify-email",
  "/verify-token",
  "/join",
  "/user-type",
  "/profile",
  "/explore",
  "/saved",
  "/settings",
  "/messages",
  "/notifications",
];

// Auth routes that should redirect authenticated users
const authRoutes = [
  "/login",
  "/create-account",
  "/find-account",
  "/reset",
  "/new-password",
  "/join",
];

// Protected routes that require authentication
const protectedRoutes = [
  "/messages",
  "/notifications",
  "/saved",
  "/settings",
  "/settings/account",
  "/settings/verified",
  "/settings/notifications",
  "/settings/notifications/filters",
  "/settings/notifications/advanced_filters",
  "/settings/your-activity",
  "/settings/password",
  "/settings/recycle-bin",
  "/settings/activity-log",
  "/settings/archive",
  "/company_register",
  "/verify/id-upload",
  "/verify/face-match",
  "/settings/deactivate",
  "/verify/success",
  "/settings/privacy-safety",
  "/settings/privacy-safety/blocked",
];

// Check if a path matches any of the routes in the array
function matchesRoute(pathname: string, routes: string[]): boolean {
  
  return routes.some((route) => {
    // Exact match for root
    if (route === "/") {
      return pathname === "/";
    }
    // Check if pathname starts with the route (handles nested routes)
    // Also handle exact matches
    return pathname === route || pathname.startsWith(route + "/");
  });
}

// Check if user is authenticated by checking for auth cookies
function isAuthenticated(request: NextRequest): boolean {
  const cookies = request.cookies.getAll();
  
  // ✅ If no cookies at all, user is definitely not authenticated
  if (cookies.length === 0) {
    return false;
  }

  // ✅ STRICT: Check for exact matches of common authentication cookie names
  // Only check for exact matches to avoid false positives from other cookies
  // Add your actual backend cookie names here - these are common patterns
  const authCookieNames = [
    "token",
    "auth",
    "session",
    "access-token",
    "refresh-token",
    "authToken",
    "jwt",
    "access_token",
    "refresh_token",
  ];

  // ✅ Check for exact matches only (case-insensitive)
  // This prevents false positives from cookies like "sessionId", "sessionStorage", etc.
  // Also require the cookie value to be substantial (at least 10 characters) to avoid matching empty or test values
  const hasAuthCookie = cookies.some((cookie) => {
    const cookieNameLower = cookie.name.toLowerCase().trim();
    const cookieValue = cookie.value?.trim() || "";
    
    // Check for exact match (case-insensitive)
    const exactMatch = authCookieNames.some(
      (name) => cookieNameLower === name.toLowerCase()
    );
    
    // ✅ If exact match found AND cookie has a value (at least 5 chars), user is authenticated
    // This prevents matching empty strings, "test", "true", etc. while allowing short tokens
    if (exactMatch && cookieValue.length >= 5) {
      return true;
    }
    
    return false;
  });

  // ✅ Only return true if we found a valid auth cookie with substantial value
  return hasAuthCookie;
}

// Check authorization status by calling profile query
async function checkAuthorizationStatus(request: NextRequest): Promise<'authorized' | 'unauthorized' | 'no-auth'> {
  // If no auth cookies, return 'no-auth'
  if (!isAuthenticated(request)) {
    return 'no-auth';
  }

  try {
    // Build cookie header for the request
    const cookieHeader = request.cookies.getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");

    // Make GraphQL query to check profile
    const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/graphql`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Cookie': cookieHeader,
      },
      body: JSON.stringify({
        query: `
          query Profile {
            profile {
              ... on UserProfile {
                id
                username
              }
              ... on CompanyProfile {
                id
                displayName
              }
            }
          }
        `,
      }),
    });

    const result = await response.json();

    // Check if query was successful
    if (result.errors && result.errors.length > 0) {
      const errorMessage = result.errors[0]?.message || '';
      if (errorMessage === 'Unauthorized') {
        return 'unauthorized';
      }
      return 'no-auth';
    }

    // If profile data exists, user is authorized
    if (result.data?.profile) {
      return 'authorized';
    }

    return 'no-auth';
  } catch (error) {
    console.error('Error checking authorization:', error);
    // On error, assume not authorized to be safe
    return 'no-auth';
  }
}

export async function middleware(request: NextRequest) {
  console.log("🔥 MIDDLEWARE RUNNING", request.nextUrl.pathname);
  console.log(
    "🍪 Cookies:",
    request.cookies.getAll().map(c => c.name)
  );

  const { pathname } = request.nextUrl;

  // Skip middleware for static files, API routes, and Next.js internals
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/static") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }
                             
  const isPublicRoute = matchesRoute(pathname, publicRoutes);
  const isAuthRoute = matchesRoute(pathname, authRoutes);
  const isProtectedRoute = matchesRoute(pathname, protectedRoutes);
  
  // ✅ Check authorization status by calling profile query
  const authStatus = await checkAuthorizationStatus(request);
  console.log('🔐 Authorization Status:', authStatus);
  const cookieStore = await cookies();
  if(authStatus === "unauthorized") {
    cookieStore.delete('accessToken')
    cookieStore.delete('refreshToken')
  }
  
  // ✅ Explicit check for verify routes (they are protected)
  // Exclude public verify routes like /verify-email and /verify-token
  const isVerifyRoute = 
    pathname.startsWith("/verify/") && 
    !pathname.startsWith("/verify-email") && 
    !pathname.startsWith("/verify-token");

  // ✅ If user is "unauthorized" (has invalid cookies) and tries to access /login, redirect to /join
  if (authStatus === "unauthorized" && pathname === "/login") {
    console.log('🚫 Unauthorized user trying to access /login, redirecting to /join');
    const url = request.nextUrl.clone();
    url.pathname = "/join";
    return NextResponse.redirect(url);
  }

  // If user is authorized and trying to access auth pages, redirect to home
  if (authStatus === "authorized" && isAuthRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // If not authorized: explicit protected routes always redirect (even under broad public prefixes like /settings/*).
  if (authStatus !== "authorized" && isProtectedRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Verify routes (not covered by publicRoutes) redirect when not authorized
  if (
    authStatus !== "authorized" &&
    isVerifyRoute &&
    !isPublicRoute
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  // Allow the request to proceed
  return NextResponse.next();
}

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder files
     */
    "/((?!api|_next/static|_next/image|Asset 1.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
