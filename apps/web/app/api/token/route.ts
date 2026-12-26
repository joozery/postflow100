import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { auth } from "@/auth";

const TTL_SECONDS = 300;

/** Short-lived API token; the format matches services/api/app/security/tokens.py. */
export async function GET() {
  const session = await auth();
  const secret = process.env.API_TOKEN_SECRET;
  if (!secret) return NextResponse.json({ error: "API_TOKEN_SECRET is not set" }, { status: 500 });
  if (!session?.user?.id || !session.sessionId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const token = await new SignJWT({ sid: session.sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.user.id)
    .setIssuer("post100-web")
    .setAudience("post100-api")
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));
  return NextResponse.json({ token, expiresIn: TTL_SECONDS }, { headers: { "Cache-Control": "no-store" } });
}
