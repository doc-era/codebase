import { NextResponse, type NextRequest } from "next/server";
import { slugFromHost } from "@/lib/slug-from-host";

export const SESSION_COOKIE = "de_portal_at";

// Reachable without a session. Everything else needs the session cookie.
const PUBLIC_PATHS = [
  "/entrar",
  "/ativar",
  "/esqueci-senha",
  "/redefinir-senha",
  "/nao-encontrado",
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * Every request belongs to one organization, named by the subdomain. No valid
 * slug: not-found page. No session cookie on an app route: login. (The cookie
 * is only a presence check to avoid a flash of the app; the API is the
 * authority and answers 401 when the session is not valid.)
 */
export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const baseDomain = process.env.PORTAL_BASE_DOMAIN ?? "";
  const slug = slugFromHost(request.headers.get("host") ?? "", baseDomain);

  if (pathname.startsWith("/api/")) {
    // The proxy route resolves the slug itself, but fail early with JSON.
    if (!slug) {
      return NextResponse.json(
        { message: "Portal não encontrado" },
        { status: 404 },
      );
    }
    return NextResponse.next();
  }

  if (!slug) {
    return NextResponse.rewrite(new URL("/nao-encontrado", request.url));
  }

  if (!isPublic(pathname) && !request.cookies.has(SESSION_COOKIE)) {
    // Relative Location: behind the TLS proxy the request URL says http.
    return new NextResponse(null, {
      status: 307,
      headers: { Location: "/entrar" },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
