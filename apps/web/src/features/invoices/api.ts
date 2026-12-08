import type {
  BillableMonth,
  BillableMonthGroupsResponse,
  BillableTimeEntry,
  Invoice,
  InvoiceCreate,
  InvoiceUpdate,
  InvoiceWithLineItems,
} from "@timeflow/shared";
import type { Api } from "../../lib/api-client";

function encodeTimeZone(timeZone: string): string {
  return encodeURIComponent(timeZone);
}

export function listInvoices(api: Api) {
  return api.get<Invoice[]>("/invoices");
}

export function getInvoice(api: Api, id: string) {
  return api.get<InvoiceWithLineItems>(`/invoices/${id}`);
}

export function listBillableMonths(
  api: Api,
  clientId: string,
  timeZone: string,
) {
  return api.get<BillableMonth[]>(
    `/invoices/billable-months?clientId=${clientId}&timeZone=${encodeTimeZone(timeZone)}`,
  );
}

export function listBillableGroups(
  api: Api,
  clientId: string,
  year: number,
  month: number,
  timeZone: string,
) {
  return api.get<BillableMonthGroupsResponse>(
    `/invoices/billable-groups?clientId=${clientId}&year=${year}&month=${month}&timeZone=${encodeTimeZone(timeZone)}`,
  );
}

export function listBillableTime(
  api: Api,
  clientId: string,
  from: number,
  to: number,
) {
  return api.get<BillableTimeEntry[]>(
    `/invoices/billable?clientId=${clientId}&from=${from}&to=${to}`,
  );
}

export function createInvoice(api: Api, body: InvoiceCreate) {
  return api.post<InvoiceWithLineItems>("/invoices", body);
}

export function updateInvoice(api: Api, id: string, body: InvoiceUpdate) {
  return api.patch<InvoiceWithLineItems>(`/invoices/${id}`, body);
}

export function deleteInvoice(api: Api, id: string) {
  return api.del<void>(`/invoices/${id}`);
}

export function bulkDeleteInvoices(api: Api, ids: string[]) {
  return api.post<{ deleted: number }>("/invoices/bulk-delete", { ids });
}
