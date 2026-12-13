import { request } from "../../shared/api/client";
import {
  clearSession,
  startSession,
  type AuthResponse,
  type CurrentUser,
} from "../../shared/api/session";

const WEB_CLIENT = "WEB";

export type LoginCredentials = {
  identifier: string;
  password: string;
};

export type ChangePasswordPayload = {
  currentPassword: string;
  newPassword: string;
};

export const authApi = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    const session = await request<AuthResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: credentials.identifier.trim(),
        password: credentials.password,
        client: WEB_CLIENT,
      }),
    });
    startSession(session);
    return session;
  },

  async logout(): Promise<void> {
    try {
      await request<void>("/auth/logout", { method: "POST" });
    } finally {
      clearSession();
    }
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await request<void>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    clearSession();
  },

  currentUser(): Promise<CurrentUser> {
    return request<CurrentUser>("/auth/me");
  },
};
