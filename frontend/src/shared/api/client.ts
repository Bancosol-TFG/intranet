import {
  clearSession,
  getAccessToken,
  getCurrentUser,
  startSession,
  type AuthResponse,
} from "./session";

export type PageResponse<T> = {
  content: T[];
  page: {
    size: number;
    number: number;
    totalElements: number;
    totalPages: number;
  };
};

export type ApiErrorDetails = {
  code?: string;
  requiredPermission?: string;
};

export type ForbiddenEvent = {
  method: string;
  path: string;
  message: string;
  code?: string;
  requiredPermission?: string;
};

type ForbiddenListener = (event: ForbiddenEvent) => void;

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL?.replace(/\/+$/, "");

if (!BACKEND_URL) {
  throw new Error("VITE_BACKEND_URL must be defined.");
}

const SESSION_PATHS = ["/auth/login", "/auth/refresh", "/auth/logout"];
const LOGIN_PATH = "/login";
const DEFAULT_METHOD = "GET";
const FORBIDDEN_LOG_MESSAGE =
  "[403 Forbidden] Petición denegada por el backend por falta de permisos.";

let pendingRefresh: Promise<boolean> | null = null;
const forbiddenListeners = new Set<ForbiddenListener>();

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly requiredPermission?: string;

  constructor(status: number, message: string, details?: ApiErrorDetails) {
    super(message);
    this.status = status;
    this.code = details?.code;
    this.requiredPermission = details?.requiredPermission;
    this.name = "ApiError";
  }
}

export function subscribeForbidden(listener: ForbiddenListener) {
  forbiddenListeners.add(listener);
  return () => {
    forbiddenListeners.delete(listener);
  };
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response = await send(path, init);

  if (response.status === 401 && !SESSION_PATHS.includes(path)) {
    if (!(await refreshSession())) {
      window.location.assign(LOGIN_PATH);
      throw new Error("La sesión ha caducado.");
    }
    response = await send(path, init);
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw await buildForbiddenError(response, path, init);
    }
    throw new ApiError(response.status, errorMessage(response));
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export function refreshSession(): Promise<boolean> {
  pendingRefresh ??= renewSession().finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

async function renewSession(): Promise<boolean> {
  const response = await send("/auth/refresh", { method: "POST" });
  if (!response.ok) {
    clearSession();
    return false;
  }
  startSession((await response.json()) as AuthResponse);
  return true;
}

function send(path: string, init?: RequestInit): Promise<Response> {
  const accessToken = getAccessToken();
  return fetch(`${BACKEND_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init?.headers,
    },
  });
}

async function buildForbiddenError(
  response: Response,
  path: string,
  init?: RequestInit,
): Promise<ApiError> {
  const details = await parseForbiddenDetails(response);
  const message = details.requiredPermission
    ? `No tienes permiso para realizar esta acción (${details.requiredPermission}).`
    : "No tienes permisos para realizar esta acción.";
  const method = (init?.method ?? DEFAULT_METHOD).toUpperCase();

  console.error(FORBIDDEN_LOG_MESSAGE, {
    method,
    path,
    code: details.code,
    requiredPermission: details.requiredPermission,
    roles: getCurrentUser()?.roles ?? [],
  });

  const event: ForbiddenEvent = {
    method,
    path,
    message,
    code: details.code,
    requiredPermission: details.requiredPermission,
  };
  for (const listener of forbiddenListeners) {
    listener(event);
  }

  return new ApiError(403, message, details);
}

async function parseForbiddenDetails(response: Response): Promise<ApiErrorDetails> {
  if (typeof response.json !== "function") {
    return {};
  }
  try {
    const body = (await response.json()) as Record<string, unknown>;
    if (!body || typeof body !== "object") {
      return {};
    }
    return {
      code: typeof body.code === "string" ? body.code : undefined,
      requiredPermission:
        typeof body.requiredPermission === "string" ? body.requiredPermission : undefined,
    };
  } catch {
    return {};
  }
}

function errorMessage(response: Response): string {
  if (response.status === 401) {
    return "El correo o la contraseña no son correctos.";
  }
  if (response.status === 403) {
    return "No tienes permisos para realizar esta acción.";
  }
  if (response.status === 409) {
    return "La operación entra en conflicto con los datos existentes.";
  }
  if (response.status === 404) {
    return "El registro ya no existe.";
  }
  if (response.status === 400) {
    return "Revisa los datos del formulario.";
  }
  return "No se ha podido completar la operación.";
}
