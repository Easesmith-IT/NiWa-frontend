import { apiClient } from "../../lib/api/api-client";
import type {
  LoginPayload,
  LoginResponse,
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
  ProfileResponse,
  RegisterPayload,
} from "./auth.types";

export const login = async (payload: LoginPayload): Promise<LoginResponse> => {
  const { data } = await apiClient.post<LoginResponse>("/auth/login", payload);
  return data;
};

export const register = async (payload: RegisterPayload): Promise<LoginResponse> => {
  const { data } = await apiClient.post<LoginResponse>("/auth/register", payload);
  return data;
};

export const requestLoginOtp = async (payload: OtpRequestPayload): Promise<OtpRequestResponse> => {
  const { data } = await apiClient.post<OtpRequestResponse>("/auth/otp/request", payload);
  return data;
};

export const verifyLoginOtp = async (payload: OtpVerifyPayload): Promise<LoginResponse> => {
  const { data } = await apiClient.post<LoginResponse>("/auth/otp/verify", payload);
  return data;
};

export const getProfile = async (): Promise<ProfileResponse> => {
  const { data } = await apiClient.get<ProfileResponse>("/auth/profile");
  return data;
};

export const logout = async (): Promise<void> => {
  await apiClient.post("/auth/logout");
};
