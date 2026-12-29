export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  businessTypeId?: "vehicle_rentals";
  name: string;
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
    jobTitle?: string | null;
    presetId?: string | null;
    accessMode?: "FULL" | "RESTRICTED";
    permissions?: Record<string, "NONE" | "READ" | "WRITE">;
    dataScope?: {
      customers: "ALL" | "ASSIGNED_ONLY" | "NONE";
      pickupDelivery: "ALL" | "ASSIGNED_ONLY";
      orders: "ALL" | "ASSIGNED_ONLY" | "STAGE_ONLY" | "NONE";
    };
    manageAttendance?: boolean;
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
    jobTitle?: string | null;
    presetId?: string | null;
    accessMode?: "FULL" | "RESTRICTED";
    permissions?: Record<string, "NONE" | "READ" | "WRITE">;
    dataScope?: {
      customers: "ALL" | "ASSIGNED_ONLY" | "NONE";
      pickupDelivery: "ALL" | "ASSIGNED_ONLY";
      orders: "ALL" | "ASSIGNED_ONLY" | "STAGE_ONLY" | "NONE";
    };
    manageAttendance?: boolean;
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
