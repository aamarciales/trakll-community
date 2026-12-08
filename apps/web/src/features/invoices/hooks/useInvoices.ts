import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import type { InvoiceCreate, InvoiceUpdate } from "@timeflow/shared";
import { useApi } from "../../../lib/api-provider";
import { queryKeys } from "../../../lib/query-keys";
import { t } from "../../../lib/i18n";
import * as api from "../api";
import { browserTimeZone } from "../../../lib/zoned-calendar";

export function useInvoices() {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.invoices,
    queryFn: () => api.listInvoices(client),
  });
}

export function useBillableMonths(clientId: string | null) {
  const client = useApi();
  const timeZone = browserTimeZone();
  return useQuery({
    queryKey: queryKeys.billableMonths(clientId ?? "", timeZone),
    queryFn: () => api.listBillableMonths(client!, clientId!, timeZone),
    enabled: clientId != null && clientId.length > 0,
  });
}

export function useBillableGroups(
  clientId: string | null,
  year: number | null,
  month: number | null,
) {
  const client = useApi();
  const timeZone = browserTimeZone();
  return useQuery({
    queryKey: queryKeys.billableGroups(
      clientId ?? "",
      year ?? 0,
      month ?? 0,
      timeZone,
    ),
    queryFn: () =>
      api.listBillableGroups(client!, clientId!, year!, month!, timeZone),
    enabled:
      clientId != null && clientId.length > 0 && year != null && month != null,
  });
}

export function useBillableGroupsMany(
  clientId: string | null,
  months: Array<{ year: number; month: number }>,
) {
  const client = useApi();
  const timeZone = browserTimeZone();
  const enabled = clientId != null && clientId.length > 0 && months.length > 0;

  return useQueries({
    queries: months.map(({ year, month }) => ({
      queryKey: queryKeys.billableGroups(clientId ?? "", year, month, timeZone),
      queryFn: () =>
        api.listBillableGroups(client!, clientId!, year, month, timeZone),
      enabled,
    })),
  });
}

export function useBillableTime(
  clientId: string | null,
  from: number,
  to: number,
) {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.billableTime(clientId ?? "", from, to),
    queryFn: () => api.listBillableTime(client!, clientId!, from, to),
    enabled: clientId != null && clientId.length > 0,
  });
}

export function useInvoice(id: string | undefined) {
  const client = useApi();
  return useQuery({
    queryKey: queryKeys.invoice(id ?? ""),
    queryFn: () => api.getInvoice(client, id!),
    enabled: id != null && id.length > 0,
  });
}

export function useUpdateInvoice() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: InvoiceUpdate }) =>
      api.updateInvoice(client, id, body),
    onSuccess: (_data, { id }) => {
      void qc.invalidateQueries({ queryKey: queryKeys.invoices });
      void qc.invalidateQueries({ queryKey: queryKeys.invoice(id) });
      void qc.invalidateQueries({ queryKey: queryKeys.billableLists });
      void qc.invalidateQueries({ queryKey: queryKeys.timeEntryLists });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboardSummary });
      toast.success(t.invoices.statusUpdated);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useCreateInvoice() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: InvoiceCreate) => api.createInvoice(client, body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: queryKeys.invoices });
      void qc.invalidateQueries({ queryKey: queryKeys.billableLists });
      void qc.invalidateQueries({ queryKey: queryKeys.timeEntryLists });
      toast.success(t.invoices.draftCreated);
    },
    onError: (e: Error) => toast.error(e.message),
  });
}

export function useDeleteInvoices() {
  const client = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      ids.length === 1
        ? api.deleteInvoice(client, ids[0]!).then(() => 1)
        : api.bulkDeleteInvoices(client, ids).then((r) => r.deleted),
    onSuccess: (_count, ids) => {
      void qc.invalidateQueries({ queryKey: queryKeys.invoices });
      void qc.invalidateQueries({ queryKey: queryKeys.billableLists });
      void qc.invalidateQueries({ queryKey: queryKeys.timeEntryLists });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboardSummary });
      for (const id of ids) {
        void qc.invalidateQueries({ queryKey: queryKeys.invoice(id) });
      }
      toast.success(
        ids.length === 1 ? t.invoices.deletedOne : t.invoices.deleted,
      );
    },
    onError: (e: Error) => toast.error(e.message),
  });
}
