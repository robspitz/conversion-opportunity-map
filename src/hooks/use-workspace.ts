import { useCallback, useEffect, useMemo, useState } from "react";

import { SAMPLE_FORM, SAMPLE_INPUT } from "@/data/sample";
import type { TemplateId } from "@/data/templates";
import {
  analyse,
  parseForm,
  presetRates,
  type CurrencySymbol,
  type FormState,
  type FunnelInput,
} from "@/engine";
import { clampPatches, NO_PATCHES, type Patches } from "@/engine/patch";
import { DEFAULT_FIX_SETTINGS, type FixSettings } from "@/engine/priority";
import { applyTemplate } from "@/journey/quick";
import {
  clearWork,
  loadWork,
  MAX_SCENARIOS,
  saveWork,
  type SavedScenario,
} from "@/journey/storage";

export type Screen = "opening" | "quiz" | "workbench" | "diagnosis";

const percentText = (fraction: number) => String(Math.round(fraction * 10000) / 100);

/** Everything the journey shares: the numbers, the patches, saved scenarios and where we are. */
export function useWorkspace() {
  const [screen, setScreen] = useState<Screen>("opening");
  const [form, setForm] = useState<FormState>(SAMPLE_FORM);
  const [validForm, setValidForm] = useState<FormState>(SAMPLE_FORM);
  const [validInput, setValidInput] = useState<FunnelInput>(SAMPLE_INPUT);
  const [isSample, setIsSample] = useState(true);
  const [businessType, setBusinessType] = useState<TemplateId>("saas");
  const [rawPatches, setRawPatches] = useState<Patches>(NO_PATCHES);
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [fixById, setFixById] = useState<Record<string, FixSettings>>({});
  const [loaded, setLoaded] = useState(false);
  const [storageOk, setStorageOk] = useState(true);

  // Pick up saved work once the page is running in the browser.
  useEffect(() => {
    const saved = loadWork();
    const input = saved ? parseForm(saved.validForm).input : null;
    if (saved && input) {
      setForm(saved.form);
      setValidForm(saved.validForm);
      setValidInput(input);
      setIsSample(saved.isSample);
      setBusinessType(saved.businessType);
      setRawPatches(saved.patches);
      setScenarios(saved.scenarios);
      setFixById(saved.fixSettings ?? {});
      if (!saved.isSample) setScreen("workbench");
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setStorageOk(
      saveWork({
        version: 1,
        form,
        validForm,
        businessType,
        isSample,
        patches: rawPatches,
        scenarios,
        fixSettings: fixById,
      }),
    );
  }, [loaded, form, validForm, businessType, isSample, rawPatches, scenarios, fixById]);

  // Keep the last valid result on screen while an input is invalid.
  const update = useCallback(
    (next: FormState, sample = false) => {
      setForm(next);
      setIsSample(sample);
      const result = parseForm(next);
      if (result.input) {
        if (sample || result.input.stages.length !== validInput.stages.length) {
          // Patches and scenarios are tied to steps, so they can't survive a change of stages.
          setRawPatches(NO_PATCHES);
          setScenarios([]);
        }
        setValidInput(result.input);
        setValidForm(next);
      }
    },
    [validInput.stages.length],
  );

  const parsed = useMemo(() => parseForm(form), [form]);
  const patches = useMemo(() => clampPatches(validInput, rawPatches), [validInput, rawPatches]);
  const base = useMemo(() => analyse(validInput), [validInput]);
  const currency: CurrencySymbol = validForm.currency;

  // Effort, confidence and speed are stored against the stage, so they survive a reorder.
  const fixId = useCallback(
    (key: string): string =>
      key === "retention"
        ? key
        : (validForm.stages[Number(key.replace("step-", "")) + 1]?.id ?? key),
    [validForm.stages],
  );
  /** Keyed by leak: "step-0", "step-1" ... and "retention". */
  const fixSettings = useMemo(() => {
    const result: Record<string, FixSettings> = {};
    validForm.stages.forEach((stage, index) => {
      const own = fixById[stage.id];
      if (index > 0 && own) result[`step-${index - 1}`] = own;
    });
    const retention = fixById["retention"];
    if (retention) result["retention"] = retention;
    return result;
  }, [validForm.stages, fixById]);

  const setFixSetting = (key: string, change: Partial<FixSettings>) => {
    const id = fixId(key);
    setFixById((current) => ({
      ...current,
      [id]: { ...DEFAULT_FIX_SETTINGS, ...current[id], ...change },
    }));
  };

  /** Patch exactly these leaks to their targets, and nothing else. */
  const placeSprint = (keys: readonly string[]) => {
    const rates: Record<number, number> = {};
    let retention: number | null = null;
    for (const leak of base.leaks) {
      if (leak.kind === "step" && leak.stepIndex !== null) {
        if (keys.includes(`step-${leak.stepIndex}`)) rates[leak.stepIndex] = leak.targetRate;
      } else if (keys.includes("retention")) retention = leak.targetRate;
    }
    setRawPatches({ rates, retention });
  };

  const patchStep = useCallback((index: number, rate: number | null) => {
    setRawPatches((current) => {
      const rates = { ...current.rates };
      if (rate === null) delete rates[index];
      else rates[index] = rate;
      return { ...current, rates };
    });
  }, []);

  const patchRetention = useCallback((rate: number | null) => {
    setRawPatches((current) => ({ ...current, retention: rate }));
  }, []);

  /** A target is always the user's own figure. Null removes it. */
  const setTarget = (stepIndex: number, rate: number | null) => {
    update(
      {
        ...form,
        stages: form.stages.map((stage, index) =>
          index === stepIndex + 1
            ? { ...stage, target: rate === null ? "" : percentText(rate) }
            : stage,
        ),
      },
      isSample,
    );
  };

  const setRetentionTarget = (rate: number | null) => {
    update({ ...form, retentionTarget: rate === null ? "" : percentText(rate) }, isSample);
  };

  /** Close part of every gap to target. Never beyond a target. */
  const applyPreset = (fraction: number) => {
    const retention =
      validInput.retention !== null &&
      validInput.retentionTarget !== null &&
      validInput.retentionTarget > validInput.retention
        ? validInput.retention + fraction * (validInput.retentionTarget - validInput.retention)
        : null;
    setRawPatches({ rates: presetRates(validInput, fraction), retention });
  };

  const saveScenario = () => {
    setScenarios((current) => {
      if (current.length >= MAX_SCENARIOS) return current;
      const used = new Set(current.map((scenario) => scenario.name));
      let number = 1;
      while (used.has(`Scenario ${number}`)) number += 1;
      return [...current, { id: `scenario-${Date.now()}`, name: `Scenario ${number}`, patches }];
    });
  };

  const reset = () => {
    clearWork();
    setForm(SAMPLE_FORM);
    setValidForm(SAMPLE_FORM);
    setValidInput(SAMPLE_INPUT);
    setIsSample(true);
    setBusinessType("saas");
    setRawPatches(NO_PATCHES);
    setScenarios([]);
    setFixById({});
    setScreen("opening");
  };

  return {
    screen,
    setScreen,
    form,
    issues: parsed.issues,
    validInput,
    currency,
    isSample,
    businessType,
    patches,
    scenarios,
    base,
    storageOk,
    update,
    fixSettings,
    setFixSetting,
    placeSprint,
    patchStep,
    patchRetention,
    setTarget,
    setRetentionTarget,
    applyPreset,
    clearPatches: () => setRawPatches(NO_PATCHES),
    saveScenario,
    loadScenario: (id: string) => {
      const scenario = scenarios.find((item) => item.id === id);
      if (scenario) setRawPatches(scenario.patches);
    },
    deleteScenario: (id: string) =>
      setScenarios((current) => current.filter((item) => item.id !== id)),
    renameScenario: (id: string, name: string) =>
      setScenarios((current) => current.map((item) => (item.id === id ? { ...item, name } : item))),
    /** Quick diagnosis finished: these are the user's own numbers now. */
    startOwn: (next: FormState, type: TemplateId) => {
      setBusinessType(type);
      setRawPatches(NO_PATCHES);
      setScenarios([]);
      update(next, false);
      setScreen("workbench");
    },
    playSample: () => {
      if (!isSample) update(SAMPLE_FORM, true);
      setBusinessType("saas");
      setScreen("workbench");
    },
    changeBusinessType: (type: TemplateId) => {
      setBusinessType(type);
      update(applyTemplate(form, type), false);
    },
    reset,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;
