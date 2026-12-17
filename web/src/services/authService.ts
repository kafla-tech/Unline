import { apiRequest } from "./api";
import type { AuthUser, ChangePasswordPayload, LoginPayload, TokenResponse } from "../types";

export const authService = {
  getMe: () => apiRequest<AuthUser>("/auth/me"),

  login: (payload: LoginPayload) =>
    apiRequest<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        device_name: payload.device_name || "UniLine Web Portal",
      }),
    }),

  logout: (refreshToken: string) =>
    apiRequest<{ message: string }>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refreshToken }),
    }),

  changePassword: (payload: ChangePasswordPayload) =>
    apiRequest<{ message: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
