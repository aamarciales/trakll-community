import { z } from "zod";
import { CURRENCIES } from "../types";

export const projectCreateSchema = z.object({
  clientId: z.string().min(1),
  name: z.string().min(1).max(200),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "color must be a hex like #A78BFA"),
  hourlyRateCents: z.number().int().nonnegative(),
  billable: z.boolean().default(true),
  /** Omit or null = no hour budget. */
  budgetHours: z.number().positive().nullable().optional(),
});

export const projectUpdateSchema = projectCreateSchema.partial();

export const projectSchema = projectCreateSchema.extend({
  id: z.string(),
  ownerUserId: z.string(),
  archivedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export const projectWithClientSchema = projectSchema.extend({
  clientName: z.string(),
  clientCurrency: z.enum(CURRENCIES),
});

export type ProjectCreate = z.infer<typeof projectCreateSchema>;
export type ProjectUpdate = z.infer<typeof projectUpdateSchema>;
export type Project = z.infer<typeof projectSchema>;
export type ProjectWithClient = z.infer<typeof projectWithClientSchema>;
