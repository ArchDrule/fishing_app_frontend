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

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  options: { authenticated?: boolean } = {},
): Promise<T> {
  const headers = new Headers(init.headers);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  headers.set("Accept", "application/json, application/problem+json");

  if (options.authenticated !== false) {
    const token = getAccessToken();

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      0,
      "Не удалось связаться с сервером. Проверьте подключение.",
    );
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const data =
      body && typeof body === "object"
        ? (body as Record<string, unknown>)
        : {};

    const message = String(
      data.detail ??
        data.message ??
        `Ошибка запроса (${response.status})`,
    );

    throw new ApiError(
      response.status,
      message,
      extractFieldErrors(body),
    );
  }

  return body as T;
}