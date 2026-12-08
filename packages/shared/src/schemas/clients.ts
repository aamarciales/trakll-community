import { z } from "zod";
import { CURRENCIES } from "../types";

export const clientCreateSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().email().optional(),
  address: z.string().max(500).optional(),
  currency: z.enum(CURRENCIES).default("USD"),
});

export const clientUpdateSchema = clientCreateSchema.partial();

export const clientSchema = clientCreateSchema.extend({
  id: z.string(),
  ownerUserId: z.string(),
  archivedAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

export type ClientCreate = z.infer<typeof clientCreateSchema>;
export type ClientUpdate = z.infer<typeof clientUpdateSchema>;
export type Client = z.infer<typeof clientSchema>;
