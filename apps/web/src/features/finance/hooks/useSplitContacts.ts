import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type {
  ContactBalance,
  FinanceContact,
  FinanceContactCreate,
  FinanceContactUpdate,
} from "@timeflow/shared";
import { useApi } from "@finance/lib/api";
import { useAuthReady } from "@finance/hooks/useAuthReady";
import { getFinanceMessages } from "../../../lib/i18n";
import { financeKeys } from "@finance/lib/query-keys";

export function useSplitContacts() {
  const api = useApi();
  const authReady = useAuthReady();
  const queryClient = useQueryClient();
  const f = getFinanceMessages();

  const contactsQuery = useQuery({
    queryKey: financeKeys.contacts,
    queryFn: () => api.get<FinanceContact[]>("/contacts"),
    enabled: authReady,
  });

  const balancesQuery = useQuery({
    queryKey: financeKeys.contactBalances,
    queryFn: () => api.get<ContactBalance[]>("/contacts/balances"),
    enabled: authReady,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: financeKeys.contacts });
    queryClient.invalidateQueries({ queryKey: financeKeys.contactBalances });
  };

  const addContact = useMutation({
    mutationFn: (body: FinanceContactCreate) => api.post("/contacts", body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.contactCreated);
    },
  });

  const updateContact = useMutation({
    mutationFn: ({
      id,
      body,
    }: {
      id: number;
      body: FinanceContactUpdate;
    }) => api.put(`/contacts/${id}`, body),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.contactUpdated);
    },
  });

  const deleteContact = useMutation({
    mutationFn: (id: number) => api.delete(`/contacts/${id}`),
    onSuccess: () => {
      invalidate();
      toast.success(f.toasts.contactDeleted);
    },
  });

  return {
    contacts: contactsQuery.data ?? [],
    balances: balancesQuery.data ?? [],
    loading: contactsQuery.isLoading || balancesQuery.isLoading,
    addContact,
    updateContact,
    deleteContact,
  };
}
