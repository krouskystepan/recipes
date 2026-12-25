import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
];

function shouldUseSecureCookies() {
  return (
    process.env.AUTH_URL?.startsWith("https://") ||
    process.env.NEXTAUTH_URL?.startsWith("https://") ||
    process.env.NODE_ENV === "production"
  );
}

function clearSessionCookies(res: NextResponse) {
  const secure = shouldUseSecureCookies();
  for (const name of SESSION_COOKIES) {
    res.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      secure: name.startsWith("__Secure-") ? true : secure,
    });
  }
  return res;
}

function hasSessionCookie(req: NextRequest) {
  return SESSION_COOKIES.some((name) => req.cookies.has(name));
}

async function readToken(req: NextRequest) {
  try {
    return await getToken({
      req,
      secret: process.env.AUTH_SECRET,
      // Auth.js defaults this to false; on HTTPS the cookie is `__Secure-…`
      secureCookie: shouldUseSecureCookies(),
    });
  } catch {
    return null;
  }
}

function isProtectedPage(pathname: string) {
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  if (pathname === "/stitky" || pathname.startsWith("/stitky/")) return true;
  if (pathname === "/ucet" || pathname.startsWith("/ucet/")) return true;
  if (pathname === "/recepty/novy") return true;
  if (/^\/recepty\/[^/]+\/upravit\/?$/.test(pathname)) return true;
  return false;
}

/** Public browse; login required for create/edit/admin/account/write APIs. */
function requiresAuth(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const method = req.method.toUpperCase();

  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/icons") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/apple-touch-icon-precomposed.png"
  ) {
    return false;
  }

  // Public pages: home, recipe detail, offline shell, shared folders
  if (pathname === "/") return false;
  if (pathname === "/recepty/offline") return false;
  if (/^\/recepty\/(?!novy$)[^/]+$/.test(pathname)) return false;
  if (pathname === "/slozky") return false;
  if (/^\/slozky\/[^/]+$/.test(pathname)) return false;

  // Public read APIs
  if (method === "GET" || method === "HEAD") {
    if (pathname.startsWith("/api/uploads/")) return false;
    if (pathname === "/api/recipes") return false;
    if (/^\/api\/recipes\/[^/]+$/.test(pathname)) return false;
    if (pathname === "/api/folders") return false;
    if (/^\/api\/folders\/[^/]+$/.test(pathname)) return false;
  }

  if (pathname.startsWith("/api/")) return true;
  return isProtectedPage(pathname);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!requiresAuth(req)) {
    // Invalid/stale session cookie on login → clear + redirect once
    if (pathname.startsWith("/login") && hasSessionCookie(req)) {
      const token = await readToken(req);
      if (!token && !req.nextUrl.searchParams.has("fresh")) {
        const url = req.nextUrl.clone();
        url.searchParams.set("fresh", "1");
        return clearSessionCookies(NextResponse.redirect(url));
      }
    }
    return NextResponse.next();
  }

  const token = await readToken(req);

  if (!token?.id) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("callbackUrl", pathname);
    return clearSessionCookies(NextResponse.redirect(url));
  }

  // Role checks belong in pages/API via auth() (refreshes JWT from DB).
  // Do not gate /admin on the cookie role alone — it stays stale until re-login.

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-touch-icon.*\\.png|uploads).*)",
  ],
};
