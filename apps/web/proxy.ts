import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic redirect only. It deliberately does not call `auth()`: that re-issues the
 * session cookie on every request, so a request still in flight could undo a sign-out.
 * The app layout checks the session and the API authorizes every request.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Customers open the links they were sent without an account.
  if (pathname.startsWith("/s/")) return;
  if (pathname === "/login" || pathname === "/register") return;
  const signedIn = request.cookies.getAll().some((c) => /^(__Secure-)?authjs\.session-token(\.\d+)?$/.test(c.name));
  // The home page is for visitors; people who are signed in go straight to work.
  if (pathname === "/") return signedIn ? NextResponse.redirect(new URL("/dashboard", request.nextUrl)) : undefined;
  if (!signedIn) return NextResponse.redirect(new URL("/login", request.nextUrl));
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"] };
