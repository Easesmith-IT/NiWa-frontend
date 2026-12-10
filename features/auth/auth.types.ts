export interface LoginPayload {
  email: string;
  password: string;
}

export interface OtpRequestPayload {
  phone: string;
}

export interface OtpRequestResponse {
  message: string;
  expiresInSeconds: number;
}

export interface OtpVerifyPayload {
  phone: string;
  otp: string;
}

export interface LoginResponse {
  accessToken?: string;
  token?: string;
  activeWorkspaceId?: string | null;
  activeMembership?: {
    workspaceId: string;
    role: string;
    status: string;
  } | null;
  operator?: {
    id: string;
    email: string;
    name: string;
    platformRole?: string;
  };
  user?: {
    id: string;
    email: string;
    phone?: string;
    name: string;
    platformRole?: string;
  };
}

export interface ProfileResponse {
  activeWorkspaceId?: string | null;
  activeMembership?: {
    workspaceId: string;
    role: string;
    status: string;
  } | null;
  operator?: {
    id: string;
    email: string;
    name: string;
    platformRole?: string;
  };
  user: {
    id: string;
    email: string;
    name: string;
    platformRole: string;
  };
}
