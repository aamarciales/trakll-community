import { z } from "zod";
import { CURRENCIES, INVOICE_STATUSES } from "../types";

export const invoiceLineItemSchema = z.object({
  id: z.string(),
  invoiceId: z.string(),
  description: z.string(),
  quantitySeconds: z.number().int().nonnegative(),
  unitRateCents: z.number().int().nonnegative(),
  amountCents: z.number().int().nonnegative(),
  sourceTimeEntryId: z.string().nullable(),
  createdAt: z.number().int(),
});

// One proposed line item coming from the "billable time" endpoint or chosen by the user.
export const invoiceLineInputSchema = z.object({
  description: z.string().min(1),
  quantitySeconds: z.number().int().nonnegative(),
  unitRateCents: z.number().int().nonnegative(),
  // One entry per line until multi-entry grouping is implemented (AUDIT F10).
  sourceTimeEntryIds: z.array(z.string()).min(1).max(1),
});

export const invoiceCreateSchema = z.object({
  clientId: z.string().min(1),
  issueDate: z.number().int(),
  dueDate: z.number().int().optional(),
  notes: z.string().max(2000).optional(),
  lineItems: z.array(invoiceLineInputSchema).min(1),
});

export const invoiceUpdateSchema = z.object({
  status: z.enum(INVOICE_STATUSES).optional(),
  dueDate: z.number().int().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const invoiceBulkDeleteSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(100),
});

export const invoiceTaxSnapshotSchema = z.object({
  taxesEnabled: z.boolean(),
  vatPercent: z.number().min(0).max(100),
  vatCents: z.number().int().nonnegative(),
  irpfPercent: z.number().min(0).max(100),
  irpfCents: z.number().int().nonnegative(),
});

export const invoiceSchema = z.object({
  id: z.string(),
  ownerUserId: z.string(),
  clientId: z.string(),
  number: z.string(),
  status: z.enum(INVOICE_STATUSES),
  issueDate: z.number().int(),
  dueDate: z.number().int().nullable(),
  currency: z.enum(CURRENCIES),
  subtotalCents: z.number().int(),
  totalCents: z.number().int(),
  taxSnapshot: invoiceTaxSnapshotSchema.nullable(),
  notes: z.string().nullable(),
  sentAt: z.number().int().nullable(),
  paidAt: z.number().int().nullable(),
  createdAt: z.number().int(),
  updatedAt: z.number().int(),
});

// Unbilled billable time for the invoice builder.
export const billableTimeEntrySchema = z.object({
  timeEntryId: z.string(),
  description: z.string(),
  projectId: z.string().nullable(),
  projectName: z.string().nullable(),
  startedAt: z.number().int(),
  endedAt: z.number().int(),
  quantitySeconds: z.number().int().nonnegative(),
  unitRateCents: z.number().int().nonnegative(),
  amountCents: z.number().int().nonnegative(),
});

/** Month bucket with unbilled billable time for a client. */
export const billableMonthSchema = z.object({
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  totalCents: z.number().int().nonnegative(),
  projectCount: z.number().int().nonnegative(),
});

/** One entry inside a project group (needed to build invoice line items). */
export const billableGroupEntrySchema = z.object({
  timeEntryId: z.string(),
  description: z.string(),
  startedAt: z.number().int(),
  endedAt: z.number().int(),
  quantitySeconds: z.number().int().nonnegative(),
  unitRateCents: z.number().int().nonnegative(),
  amountCents: z.number().int().nonnegative(),
});

/** Unbilled billable time grouped by project for one calendar month. */
export const billableProjectGroupSchema = z.object({
  projectId: z.string().nullable(),
  projectName: z.string(),
  totalSeconds: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
  entryCount: z.number().int().nonnegative(),
  entries: z.array(billableGroupEntrySchema).min(1),
});

export const billableAlreadyInvoicedSchema = z.object({
  entryCount: z.number().int().nonnegative(),
  totalSeconds: z.number().int().nonnegative(),
  totalCents: z.number().int().nonnegative(),
});

export const billableMonthGroupsResponseSchema = z.object({
  groups: z.array(billableProjectGroupSchema),
  alreadyInvoiced: billableAlreadyInvoicedSchema,
});

export const invoiceWithLineItemsSchema = invoiceSchema.extend({
  lineItems: z.array(invoiceLineItemSchema),
});

export type InvoiceLineItem = z.infer<typeof invoiceLineItemSchema>;
export type InvoiceTaxSnapshot = z.infer<typeof invoiceTaxSnapshotSchema>;
export type InvoiceLineInput = z.infer<typeof invoiceLineInputSchema>;
export type InvoiceCreate = z.infer<typeof invoiceCreateSchema>;
export type InvoiceUpdate = z.infer<typeof invoiceUpdateSchema>;
export type InvoiceBulkDelete = z.infer<typeof invoiceBulkDeleteSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type BillableTimeEntry = z.infer<typeof billableTimeEntrySchema>;
export type BillableMonth = z.infer<typeof billableMonthSchema>;
export type BillableGroupEntry = z.infer<typeof billableGroupEntrySchema>;
export type BillableProjectGroup = z.infer<typeof billableProjectGroupSchema>;
export type BillableAlreadyInvoiced = z.infer<
  typeof billableAlreadyInvoicedSchema
>;
export type BillableMonthGroupsResponse = z.infer<
  typeof billableMonthGroupsResponseSchema
>;
export type InvoiceWithLineItems = z.infer<typeof invoiceWithLineItemsSchema>;
