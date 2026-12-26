import { NextResponse } from "next/server";
import { apiInternal } from "@/lib/server-api";

export async function POST(request: Request) {
  // Only same-origin JSON: blocks cross-site form posts.
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "Invalid input" } }, { status: 415 });
  const response = await apiInternal("/auth/register", await request.json());
  return NextResponse.json(await response.json(), { status: response.status });
}
