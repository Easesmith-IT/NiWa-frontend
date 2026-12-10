export type WorkspaceRole = "owner" | "admin" | "member" | "viewer";
export type MembershipStatus = "active" | "invited" | "suspended";
export type AccessPermissionLevel = "NONE" | "READ" | "WRITE";
export type MemberAccessMode = "FULL" | "RESTRICTED";

export interface MemberDataScope {
  customers: "ALL" | "ASSIGNED_ONLY" | "NONE";
  pickupDelivery: "ALL" | "ASSIGNED_ONLY";
  orders: "ALL" | "ASSIGNED_ONLY" | "STAGE_ONLY" | "NONE";
}

export interface PermissionCapabilityItem {
  key: string;
  moduleKey: string;
  plainTitle: string;
  plainDescription: string;
  supportsWrite: boolean;
}

export interface WorkspaceAccessPresetItem {
  slug: string;
  name: string;
  description: string;
  baseRole: "admin" | "member" | "viewer";
  accessMode: MemberAccessMode;
  permissions: Record<string, AccessPermissionLevel>;
  dataScope: MemberDataScope;
}

export interface WorkspaceAccessOptionsResponse {
  businessTypeId: string | null;
  capabilities: PermissionCapabilityItem[];
  presets: WorkspaceAccessPresetItem[];
}

export interface WorkspaceMemberUser {
  _id?: string;
  email: string;
  name: string;
  platformRole: string;
  isActive: boolean;
}

export interface WorkspaceMemberItem {
  id: string;
  userId: string;
  workspaceId: string;
  role: WorkspaceRole;
  status: MembershipStatus;
  jobTitle?: string | null;
  presetId?: string | null;
  accessMode?: MemberAccessMode;
  permissions?: Record<string, AccessPermissionLevel>;
  dataScope?: MemberDataScope;
  manageAttendance?: boolean;
  invitedBy?: string | null;
  joinedAt?: string;
  user?: WorkspaceMemberUser | null;
}

export interface GetMembersResponse {
  members: WorkspaceMemberItem[];
  count: number;
}

export interface AddMemberPayload {
  email?: string;
  phone?: string;
  role: WorkspaceRole;
  jobTitle?: string | null;
  presetId?: string | null;
  accessMode?: MemberAccessMode;
  permissions?: Record<string, AccessPermissionLevel>;
  dataScope?: Partial<MemberDataScope>;
}

export interface UpdateMemberPayload {
  role?: WorkspaceRole;
  status?: MembershipStatus;
  jobTitle?: string | null;
  presetId?: string | null;
  accessMode?: MemberAccessMode;
  permissions?: Record<string, AccessPermissionLevel>;
  dataScope?: Partial<MemberDataScope>;
  manageAttendance?: boolean;
}
