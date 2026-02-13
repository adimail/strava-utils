import { toast } from "react-hot-toast";

const CONFIG = {
  apiBaseUrl: import.meta.env.PUBLIC_API_URL || "",
  authTokenKey: "auth_token",
} as const;

export class ApiError extends Error {
  status: number;
  data: any;
  isSystemError: boolean;

  constructor(message: string, status: number, data: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.isSystemError = status >= 500;
  }
}

interface ApiOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  data?: unknown;
  token?: string | null;
  headers?: Record<string, string>;
  suppressToastOn?: number[];
  systemErrorMessage?: string;
  signal?: AbortSignal;
}

export const getStoredToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(CONFIG.authTokenKey);
};

export async function apiFetch<T>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T> {
  const {
    method = "GET",
    data,
    token = getStoredToken(),
    headers = {},
    suppressToastOn = [],
    systemErrorMessage = "A system error occurred. Our team has been notified.",
    signal,
  } = options;

  const requestHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  try {
    const response = await fetch(`${CONFIG.apiBaseUrl}/backend${endpoint}`, {
      method,
      headers: requestHeaders,
      body: data ? JSON.stringify(data) : undefined,
      signal,
    });

    const status = response.status;

    if (status === 204) return {} as T;

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const backendMessage = errorData.message || errorData.error;

      const isSystem = status >= 500;
      const message = isSystem
        ? systemErrorMessage
        : backendMessage || `Request failed (${status})`;

      if (status === 401 && typeof window !== "undefined") {
        localStorage.removeItem(CONFIG.authTokenKey);
      }

      if (!suppressToastOn.includes(status)) {
        if (isSystem) {
          console.error(`[System Error ${status}]:`, backendMessage, errorData);
          toast.error(message, { id: "system-error" });
        } else {
          toast.error(message);
        }
      }

      throw new ApiError(message, status, errorData);
    }

    const text = await response.text();
    return text ? JSON.parse(text) : ({} as T);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error).name === "AbortError") throw error;

    const networkErrorMessage =
      "Connection failed. Please check your internet.";
    toast.error(networkErrorMessage);
    throw new ApiError(networkErrorMessage, 0, {});
  }
}
