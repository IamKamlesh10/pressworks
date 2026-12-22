export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
/** Calls the platform API and turns every failure into a message worth showing. */
export async function api<T = { ok: true }>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1${path}`, {
      method,
      ...(body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, "We could not reach the server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new ApiError(
      res.status,
      data.error ?? "Something went wrong. Please try again.",
      data.details,
    );
  return data;
}
export interface UploadedAsset {
  id: string;
  name: string;
  kind: "png" | "jpg" | "svg" | "pdf";
  width: number | null;
  height: number | null;
}
/** Sends a file straight to storage with a one-time link, then has the server check it. */
export async function uploadAsset(file: File, orderId?: string): Promise<UploadedAsset> {
  const { id, url } = await api<{ id: string; url: string }>("/assets", {
    name: file.name,
    size: file.size,
    orderId,
  });
  const res = await fetch(url, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  }).catch(() => null);
  if (!res?.ok) throw new ApiError(0, "The upload did not finish. Please try again.");
  return api<UploadedAsset>(`/assets/${id}`, {}, "POST");
}
