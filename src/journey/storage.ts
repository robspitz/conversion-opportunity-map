// Saves work in this browser only. Nothing here ever leaves the device.
// If local storage is unavailable the app carries on without saving.
import type { TemplateId } from "@/data/templates";
import { TEMPLATES } from "@/data/templates";
import type { FormState } from "@/engine";
import type { Patches } from "@/engine/patch";

export const STORAGE_KEY = "growth-leak:v1";
export const MAX_SCENARIOS = 3;

export interface SavedScenario {
  id: string;
  name: string;
  patches: Patches;
}

export interface SavedWork {
  version: 1;
  form: FormState;
  /** The last form that passed validation, so the pipes have something to show. */
  validForm: FormState;
  businessType: TemplateId;
  isSample: boolean;
  patches: Patches;
  scenarios: SavedScenario[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isForm = (value: unknown): value is FormState =>
  isRecord(value) &&
  Array.isArray(value["stages"]) &&
  value["stages"].every(
    (stage) =>
      isRecord(stage) && typeof stage["name"] === "string" && typeof stage["count"] === "string",
  ) &&
  typeof value["revenuePerCustomer"] === "string" &&
  typeof value["currency"] === "string";

const isPatches = (value: unknown): value is Patches =>
  isRecord(value) &&
  isRecord(value["rates"]) &&
  (value["retention"] === null || typeof value["retention"] === "number");

/** Reads saved work. Returns null when there is none or it cannot be trusted. */
export function parseSavedWork(text: string | null): SavedWork | null {
  if (!text) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (!isRecord(data) || data["version"] !== 1) return null;
    if (!isForm(data["form"]) || !isForm(data["validForm"]) || !isPatches(data["patches"]))
      return null;
    const scenarios = Array.isArray(data["scenarios"])
      ? data["scenarios"].filter(
          (item): item is SavedScenario =>
            isRecord(item) &&
            typeof item["id"] === "string" &&
            typeof item["name"] === "string" &&
            isPatches(item["patches"]),
        )
      : [];
    const type = TEMPLATES.find((template) => template.id === data["businessType"])?.id ?? "other";
    return {
      version: 1,
      form: data["form"],
      validForm: data["validForm"],
      businessType: type,
      isSample: data["isSample"] === true,
      patches: data["patches"],
      scenarios: scenarios.slice(0, MAX_SCENARIOS),
    };
  } catch {
    return null;
  }
}

export function loadWork(): SavedWork | null {
  try {
    return parseSavedWork(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/** Returns false when the browser would not save. */
export function saveWork(work: SavedWork): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(work));
    return true;
  } catch {
    return false;
  }
}

export function clearWork(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
