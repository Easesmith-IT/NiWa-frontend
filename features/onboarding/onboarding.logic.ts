import type { AxiosError } from "axios";
import type {
  BusinessTypeId,
  CatalogModuleDefinition,
  InterfaceLanguage,
  OnboardingCatalog,
} from "./onboarding.types";

export interface OnboardingDraft {
  workspaceId: string;
  step: 1 | 2 | 3 | 4;
  interfaceLanguage: InterfaceLanguage;
  businessName: string;
  businessTypeId: BusinessTypeId | "";
  selectedModuleKeys: string[];
  showAllTools: boolean;
}

const DRAFT_STORAGE_PREFIX = "niwa:onboarding-draft:";

export function loadOnboardingDraft(workspaceId: string | null): OnboardingDraft | null {
  if (!workspaceId || typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${DRAFT_STORAGE_PREFIX}${workspaceId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OnboardingDraft;
    if (parsed.workspaceId !== workspaceId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  if (typeof window === "undefined" || !draft.workspaceId) return;
  try {
    window.sessionStorage.setItem(`${DRAFT_STORAGE_PREFIX}${draft.workspaceId}`, JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearOnboardingDraft(workspaceId?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (workspaceId) {
      window.sessionStorage.removeItem(`${DRAFT_STORAGE_PREFIX}${workspaceId}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.sessionStorage.length; i += 1) {
      const key = window.sessionStorage.key(i);
      if (key?.startsWith(DRAFT_STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => window.sessionStorage.removeItem(k));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Resolves transitive dependencies using the backend-published catalog.
 * Returns { resolvedKeys, autoAddedKeys }.
 */
export function resolveCatalogSelection(
  requestedKeys: string[],
  catalogModules: CatalogModuleDefinition[],
): { resolvedKeys: string[]; autoAddedKeys: string[] } {
  const byKey = new Map(catalogModules.map((m) => [m.key.toLowerCase(), m]));
  const requestedSet = new Set(requestedKeys.map((k) => k.toLowerCase()).filter((k) => byKey.has(k)));
  const resolved = new Set<string>(requestedSet);

  let changed = true;
  while (changed) {
    changed = false;
    for (const key of [...resolved]) {
      const def = byKey.get(key);
      for (const dep of def?.dependencies ?? []) {
        const depKey = dep.toLowerCase();
        if (byKey.has(depKey) && !resolved.has(depKey)) {
          resolved.add(depKey);
          changed = true;
        }
      }
    }
  }

  const autoAddedKeys = [...resolved].filter((k) => {
    const def = byKey.get(k);
    return !requestedSet.has(k) && !def?.isCore;
  });

  return {
    resolvedKeys: [...resolved],
    autoAddedKeys,
  };
}

/**
 * Finds which currently selected modules depend on `targetKey`.
 * If non-empty, `targetKey` cannot be deselected until those dependents are deselected.
 */
export function getBlockingDependents(
  targetKey: string,
  selectedKeys: string[],
  catalogModules: CatalogModuleDefinition[],
): CatalogModuleDefinition[] {
  const normalized = targetKey.toLowerCase();
  const selectedSet = new Set(selectedKeys.map((k) => k.toLowerCase()));
  return catalogModules.filter(
    (mod) =>
      selectedSet.has(mod.key.toLowerCase()) &&
      mod.key.toLowerCase() !== normalized &&
      mod.dependencies.some((d) => d.toLowerCase() === normalized),
  );
}

/**
 * Retains only valid module keys when a catalog version changes (409 recovery).
 */
export function filterValidModuleKeys(
  keys: string[],
  catalog: OnboardingCatalog,
): string[] {
  const validOptional = new Set(
    catalog.modules.filter((m) => !m.isCore).map((m) => m.key.toLowerCase()),
  );
  return keys.filter((k) => validOptional.has(k.toLowerCase()));
}

export type OnboardingSaveErrorKind = "validation" | "forbidden" | "stale_catalog" | "lost_response" | "unknown";

export interface ClassifiedSaveError {
  kind: OnboardingSaveErrorKind;
  message: string;
}

export function classifyOnboardingSaveError(err: unknown): ClassifiedSaveError {
  const axiosErr = err as AxiosError<{ message?: string; error?: string }>;
  const status = axiosErr?.response?.status;
  const serverMsg = axiosErr?.response?.data?.message || axiosErr?.response?.data?.error;

  if (!axiosErr?.response) {
    return {
      kind: "lost_response",
      message: "Connection interrupted before confirmation. Checking your saved setup before retrying.",
    };
  }
  if (status === 409) {
    return {
      kind: "stale_catalog",
      message: serverMsg || "Setup options were updated. Please review your selections and try again.",
    };
  }
  if (status === 403) {
    return {
      kind: "forbidden",
      message: serverMsg || "Only workspace owners or admins can change business setup.",
    };
  }
  if (status === 400 || status === 422) {
    return {
      kind: "validation",
      message: serverMsg || "Please check your business setup details and try again.",
    };
  }
  return {
    kind: "unknown",
    message: serverMsg || "Could not save your setup. Your draft is preserved—please try again.",
  };
}
