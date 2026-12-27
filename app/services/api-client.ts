export type ApiFieldErrors = Record<string, string>;

export class ApiError extends Error {
  status: number;
  fieldErrors: ApiFieldErrors;

  constructor(
    status: number,
    message: string,
    fieldErrors: ApiFieldErrors = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

let getAccessToken: () => string | null = () => null;

export function setAccessTokenGetter(getter: () => string | null) {
  getAccessToken = getter;
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8080"
).replace(/\/$/, "");

function extractFieldErrors(body: unknown): ApiFieldErrors {
  if (!body || typeof body !== "object") return {};

  const data = body as Record<string, unknown>;
  const result: ApiFieldErrors = {};

  const candidates = data.errors ?? data.fieldErrors ?? data.violations;

  if (Array.isArray(candidates)) {
    for (const item of candidates) {
      if (!item || typeof item !== "object") continue;

      const entry = item as Record<string, unknown>;
      const field = String(entry.field ?? entry.name ?? "");
      const message = String(
        entry.defaultMessage ?? entry.message ?? entry.reason ?? "",
      );

      if (field && message) result[field] = message;
    }
  } else if (candidates && typeof candidates === "object") {
    for (const [field, message] of Object.entries(
      candidates as Record<string, unknown>,
    )) {
      if (typeof message === "string") {
        result[field] = message;
      }
    }
  }

  return result;
}

async function apiFetch(
  path: string,
  init: RequestInit,
  options: { authenticated?: boolean },
  accept: string,
): Promise<Response> {
  const headers = new Headers(init.headers);
  // Let the browser generate the multipart boundary for FormData.
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  headers.set("Accept", accept);
  if (options.authenticated !== false) {
    const token = getAccessToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  try {
    return await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
  } catch (reason) {
    if (init.signal?.aborted) throw reason;
    throw new ApiError(0, "Не удалось связаться с сервером. Проверьте подключение.");
  }
}

function responseError(response: Response, body: unknown): ApiError {
  const data = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const message = String(data.detail ?? data.message ?? `Ошибка запроса (${response.status})`);
  return new ApiError(response.status, message, extractFieldErrors(body));
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { authenticated?: boolean } = {},
): Promise<T> {
  const response = await apiFetch(path, init, options, "application/json, application/problem+json");
  const body = await response.json().catch(() => null);
  if (!response.ok) throw responseError(response, body);
  return body as T;
}

/** Private photos still require JWT; do not put the token into the img URL. */
export async function apiBlobRequest(path: string, signal?: AbortSignal): Promise<Blob> {
  const response = await apiFetch(path, { signal, cache: "no-store" }, {}, "image/jpeg, image/png, application/problem+json");
  if (!response.ok) throw responseError(response, await response.json().catch(() => null));
  const contentType = response.headers.get("Content-Type")?.split(";")[0].trim();
  if (contentType !== "image/jpeg" && contentType !== "image/png") {
    throw new ApiError(0, "Сервер вернул неподдерживаемый тип изображения.");
  }
  return response.blob();
}
