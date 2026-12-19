/** Browser-side API helper mirroring the original `api()` function. */
export async function api<T>(path: string, body?: unknown, method?: string): Promise<T> {
  const res = await fetch("/api/" + path, {
    method: method ?? (body ? "POST" : "GET"),
    headers: body ? { "content-type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error((data as { error?: string } | null)?.error || "Request failed") as Error & { status?: number };
    error.status = res.status;
    throw error;
  }
  return data as T;
}
