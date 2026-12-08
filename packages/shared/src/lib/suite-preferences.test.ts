import { describe, expect, it } from "vitest";
import { appSettingsSchema, defaultAppSettings } from "../schemas/settings";
import {
  isSuiteEnabled,
  needsSuiteOnboarding,
  normalizeSuitePreferences,
  primarySuitePath,
} from "../suite-preferences";

describe("suite preferences", () => {
  it("defaults keep legacy users on both suites with trak primary", () => {
    const settings = appSettingsSchema.parse({});
    expect(settings.suitesEnabled).toEqual(["trak", "finance"]);
    expect(settings.primarySuite).toBe("trak");
    expect(settings.suiteOnboardingCompleted).toBe(true);
  });

  it("fresh install settings require onboarding", () => {
    const settings = defaultAppSettings();
    expect(settings.suiteOnboardingCompleted).toBe(false);
    expect(needsSuiteOnboarding(false, settings)).toBe(true);
  });

  it("rejects primary suite that is not enabled", () => {
    const parsed = appSettingsSchema.safeParse({
      ...defaultAppSettings(),
      suitesEnabled: ["finance"],
      primarySuite: "trak",
    });
    expect(parsed.success).toBe(false);
  });

  it("detects onboarding for accounts without a settings row", () => {
    expect(needsSuiteOnboarding(false, defaultAppSettings())).toBe(true);
    expect(
      needsSuiteOnboarding(false, {
        ...defaultAppSettings(),
        suiteOnboardingCompleted: true,
      }),
    ).toBe(false);
    expect(
      needsSuiteOnboarding(true, {
        ...defaultAppSettings(),
        suiteOnboardingCompleted: false,
      }),
    ).toBe(true);
    expect(
      needsSuiteOnboarding(true, {
        ...defaultAppSettings(),
        suiteOnboardingCompleted: true,
      }),
    ).toBe(false);
  });

  it("normalizes enabled suites and primary", () => {
    expect(
      normalizeSuitePreferences(["finance", "finance"], "trak"),
    ).toEqual({
      suitesEnabled: ["finance"],
      primarySuite: "finance",
    });
    expect(isSuiteEnabled(defaultAppSettings(), "finance")).toBe(true);
    expect(primarySuitePath(defaultAppSettings())).toBe("/today");
  });
});
