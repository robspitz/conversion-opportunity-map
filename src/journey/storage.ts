// Saves work in this browser only. Nothing here ever leaves the device.
// If local storage is unavailable the app carries on without saving.
import type { TemplateId } from "@/data/templates";
import { TEMPLATES } from "@/data/templates";
import type { FormState } from "@/engine";
import type { Patches } from "@/engine/patch";
import type { FixSettings } from "@/engine/priority";

export const STORAGE_KEY = "growth-leak:v2";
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
  /** Effort, confidence and speed for each leak, keyed by stage id or "retention". */
  fixSettings?: Record<string, FixSettings>;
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

const CONFIDENCES = ["guess", "some", "proven"] as const;
const SPEEDS = ["fast", "medium", "slow"] as const;

function parseFixSettings(value: unknown): Record<string, FixSettings> {
  const result: Record<string, FixSettings> = {};
  if (!isRecord(value)) return result;
  for (const [key, item] of Object.entries(value)) {
    if (!isRecord(item)) continue;
    const effort = item["effort"];
    const confidence = CONFIDENCES.find((option) => option === item["confidence"]);
    const speed = SPEEDS.find((option) => option === item["speed"]);
    if (typeof effort !== "number" || !Number.isFinite(effort) || !confidence || !speed) continue;
    result[key] = { effort: Math.min(5, Math.max(1, Math.round(effort))), confidence, speed };
  }
  return result;
}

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
      fixSettings: parseFixSettings(data["fixSettings"]),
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
