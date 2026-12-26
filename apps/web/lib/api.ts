export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: { field?: string; message: string }[],
  ) {
    super(message);
  }
}

let cached: { token: string; expires: number } | null = null;

export async function getToken(): Promise<string> {
  if (cached && cached.expires > Date.now()) return cached.token;
  const response = await fetch("/api/token", { cache: "no-store" });
  if (response.status === 401) return redirectToLogin();
  if (!response.ok) throw new ApiError(response.status, "INTERNAL_ERROR", "Cannot get an access token");
  const body = (await response.json()) as { token: string; expiresIn: number };
  cached = { token: body.token, expires: Date.now() + (body.expiresIn - 30) * 1000 };
  return body.token;
}

async function redirectToLogin(): Promise<never> {
  cached = null;
  // The cookie may outlive a revoked server session, so clear it before leaving.
  const { signOut } = await import("next-auth/react");
  await signOut({ redirectTo: "/login" });
  return new Promise<never>(() => {});
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${await getToken()}`);
  let response: Response;
  try {
    response = await fetch(`${API_URL}/api/v1${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, "NETWORK", "Cannot reach the server");
  }
  if (response.status === 401) return redirectToLogin();
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const error = body?.error ?? {};
    throw new ApiError(response.status, error.code ?? "HTTP_ERROR", error.message ?? response.statusText, error.details);
  }
  return response;
}

export async function api<T = void>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = options.body instanceof FormData;
  const response = await send(path, {
    method: options.method ?? "GET",
    headers: options.body && !form ? { "Content-Type": "application/json" } : undefined,
    body: form ? (options.body as FormData) : options.body ? JSON.stringify(options.body) : undefined,
  });
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export async function download(path: string, filename: string): Promise<void> {
  const url = URL.createObjectURL(await (await send(path, {})).blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params))
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `?${text}` : "";
}
