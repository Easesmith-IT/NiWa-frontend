export type InterfaceLanguage = "english" | "hindi" | "hinglish";

export type BusinessTypeId =
  | "retail"
  | "wholesale_distribution"
  | "services_bookings"
  | "salon"
  | "vehicle_rentals"
  | "laundry"
  | "real_estate"
  | "travel_agents"
  | "online_sellers"
  | "b2b_manufacturing_trading"
  | "clinics_diagnostics"
  | "auto_machinery_equipment";

export type ModuleSetupStatus = "READY" | "SETTING_UP" | "NEEDS_ATTENTION" | "DISABLED";
export type ModuleSelectionSource = "required" | "preset" | "user_enabled" | "user_disabled";

export interface CatalogModuleDefinition {
  key: string;
  name: string;
  description: string;
  dependencies: string[];
  isCore: boolean;
  outcomeLabel?: string;
  outcomeDescription?: string;
}

export interface BusinessTypePreset {
  id: BusinessTypeId;
  version: number;
  label: string;
  coreRecord: "order" | "booking" | "lead" | "enquiry" | "appointment" | "job";
  thirdTabLabel: string;
  primaryAction: string;
  defaultWorkflow: string[];
  recommendedModules: string[];
  queues: string[];
}

export interface OnboardingCatalog {
  moduleCatalogVersion: number;
  modules: CatalogModuleDefinition[];
  businessTypes: BusinessTypePreset[];
}

export interface WorkspaceOnboardingRecord {
  _id?: string;
  workspaceId: string;
  businessTypeId: BusinessTypeId;
  businessName?: string;
  workflowPresetId: string;
  workflowPresetVersion: number;
  moduleCatalogVersion: number;
  interfaceLanguage: InterfaceLanguage;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorkspaceModuleView {
  key: string;
  name: string;
  description: string;
  isCore: boolean;
  dependencies: string[];
  outcomeLabel?: string;
  outcomeDescription?: string;
  status: "ENABLED" | "DISABLED";
  setupStatus: ModuleSetupStatus;
  setupErrorCode?: string;
  setupErrorMessage?: string;
  setupAttemptedAt?: string;
  selectionSource: ModuleSelectionSource;
  catalogVersion: number;
  enabledAt?: string;
  enabledBy?: string;
}

export interface WorkspaceOnboardingResponse {
  onboarding: WorkspaceOnboardingRecord | null;
  catalog: OnboardingCatalog;
  modules: WorkspaceModuleView[];
  canManage: boolean;
  canBook?: boolean;
}

export interface ApplyOnboardingPayload {
  businessTypeId: BusinessTypeId;
  businessName?: string;
  moduleKeys?: string[];
  interfaceLanguage?: InterfaceLanguage;
  moduleCatalogVersion?: number;
}

export interface ApplyOnboardingResponse {
  onboarding: WorkspaceOnboardingRecord;
  modules: WorkspaceModuleView[];
  preset: BusinessTypePreset;
  moduleCatalogVersion: number;
}

export interface UserWorkspaceSummary {
  workspaceId: string;
  role: string;
  status: string;
  businessName: string | null;
  businessTypeId: BusinessTypeId | null;
  accessMode?: "FULL" | "RESTRICTED";
  permissions?: Record<string, "NONE" | "READ" | "WRITE">;
  dataScope?: {
    customers?: "ALL" | "ASSIGNED_ONLY" | "NONE";
    pickupDelivery?: "ALL" | "ASSIGNED_ONLY";
    orders?: "ALL" | "ASSIGNED_ONLY" | "STAGE_ONLY" | "NONE";
  };
  manageAttendance?: boolean;
}
