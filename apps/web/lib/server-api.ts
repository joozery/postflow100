/** Server-only calls to FastAPI that prove they come from the web app. */
export function apiInternal(path: string, body: unknown): Promise<Response> {
  return fetch(`${process.env.API_INTERNAL_URL ?? "http://127.0.0.1:8100"}/api/v1${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Internal-Secret": process.env.INTERNAL_API_SECRET ?? "" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
}
