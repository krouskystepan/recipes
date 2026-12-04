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

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const isPublic =
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/icons") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/favicon.ico" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/apple-touch-icon-precomposed.png";

  if (isPublic) {
    // Invalid/stale session cookie → clear + redirect once so auth() doesn't blow up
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

  if (!token) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("callbackUrl", pathname);
    return clearSessionCookies(NextResponse.redirect(url));
  }

  if (pathname.startsWith("/admin") && token.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|apple-touch-icon.*\\.png|uploads).*)",
  ],
};
