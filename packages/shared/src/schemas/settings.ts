import { z } from "zod";
import { CURRENCIES } from "../types";
import { SUITE_IDS } from "../suite-preferences";

const suiteIdSchema = z.enum(SUITE_IDS);

// App settings: one row per owner, stored server-side so web/desktop/mobile
// stay in sync. Rate/percent fields stay strings — they mirror free-form
// inputs; parsing happens at the point of use (see invoice-display).
export const appSettingsSchema = z
  .object({
  displayName: z.string().max(200).default(""),
  role: z.string().max(200).default(""),
  businessName: z.string().max(200).default(""),
  taxId: z.string().max(100).default(""),
  businessAddress: z.string().max(500).default(""),
  defaultRate: z.string().max(20).default("75"),
  defaultCurrency: z.enum(CURRENCIES).default("USD"),
  taxesEnabled: z.boolean().default(false),
  vatPercent: z.string().max(10).default("21"),
  irpfPercent: z.string().max(10).default("15"),
  invoicePrefix: z.string().max(20).default("TF-"),
  bankAccount: z.string().max(2000).default(""),
  paymentTermsDays: z.string().max(10).default("30"),
  notifyTimer: z.boolean().default(true),
  notifyWeekly: z.boolean().default(true),
  notifyOverdue: z.boolean().default(false),
  /** False only for brand-new accounts until suite onboarding completes. */
  suiteOnboardingCompleted: z.boolean().default(true),
  suitesEnabled: z
    .array(suiteIdSchema)
    .min(1)
    .max(2)
    .default(["trak", "finance"]),
  primarySuite: suiteIdSchema.default("trak"),
})
  .superRefine((data, ctx) => {
    if (!data.suitesEnabled.includes(data.primarySuite)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "primarySuite must be one of suitesEnabled",
        path: ["primarySuite"],
      });
    }
  });

export type AppSettings = z.infer<typeof appSettingsSchema>;

export const defaultAppSettings = (): AppSettings =>
  appSettingsSchema.parse({ suiteOnboardingCompleted: false });
