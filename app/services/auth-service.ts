import { apiRequest } from "./api-client";

export type UserProfile = {
  id: string;
  email: string;
  displayName: string;
};

export type AuthResponse = {
  accessToken: string;
  user: UserProfile;
};

export type RegisterPayload = {
  email: string;
  password: string;
  displayName: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export function registerRequest(payload: RegisterPayload) {
  return apiRequest<AuthResponse>(
    "/api/v1/auth/register",
    { method: "POST", body: JSON.stringify(payload) },
    { authenticated: false },
  );
}

export function loginRequest(payload: LoginPayload) {
  return apiRequest<AuthResponse>(
    "/api/v1/auth/login",
    { method: "POST", body: JSON.stringify(payload) },
    { authenticated: false },
  );
}
