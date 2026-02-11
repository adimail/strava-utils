import { toast } from "react-hot-toast";

const CONFIG = {
  apiBaseUrl: import.meta.env.PUBLIC_API_URL || "",
  authTokenKey: "auth_token",
} as const;

/**
 * Custom Error class to capture API-specific metadata
 */
export class ApiError extends Error {
  status: number;
  data: any;
  isSystemError: boolean;

  constructor(message: string, status: number, data: any) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    // 500+ is a System Error, 400-499 is a User/Request Error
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
    method = "GET", // Default to GET for safety
    data,
    token = getStoredToken(),
    headers = {},
    suppressToastOn = [],
    systemErrorMessage = "A system error occurred. Our team has been notified.",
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
    });

    const status = response.status;

    // Handle 204 No Content
    if (status === 204) return {} as T;

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const backendMessage = errorData.message || errorData.error;

      // 1. Determine User vs System message
      const isSystem = status >= 500;
      const message = isSystem
        ? systemErrorMessage
        : backendMessage || `Request failed (${status})`;

      // 2. Global Side Effects (e.g., Logout on 401)
      if (status === 401 && typeof window !== "undefined") {
        localStorage.removeItem(CONFIG.authTokenKey);
        // Optional: window.location.href = "/signin";
      }

      // 3. UI Notification Logic
      if (!suppressToastOn.includes(status)) {
        if (isSystem) {
          console.error(`[System Error ${status}]:`, backendMessage, errorData);
          toast.error(message, { id: "system-error" }); // Unique ID prevents duplicates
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

    // Handle Network/CORS/Timeout errors
    const networkErrorMessage =
      "Connection failed. Please check your internet.";
    toast.error(networkErrorMessage);
    throw new ApiError(networkErrorMessage, 0, {});
  }
}
