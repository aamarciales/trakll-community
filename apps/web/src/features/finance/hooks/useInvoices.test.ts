import { beforeEach, describe, expect, it, vi } from "vitest";
import { financeKeys } from "@finance/lib/query-keys";
import { useInvoices } from "./useInvoices";

const mock = vi.hoisted(() => ({
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  transaction: {
    id: 7,
    invoiceId: 1,
    date: "2026-09-01",
    type: "transfer",
    concept: "My account",
    categoryId: 2,
    amount: 100,
    currency: "USD",
    trm: 4000,
    amountInBase: 100,
    amountInSecondary: 400000,
    flowDirection: "inflow",
    createdAt: "",
    updatedAt: "",
  },
  invoice: {
    id: 1,
    transactionId: 7,
    merchant: "My account",
    date: "2026-09-01",
    total: 100,
    currency: "USD",
    trm: 4000,
    itemCount: 1,
    createdAt: "",
  },
  item: {
    id: 1,
    invoiceId: 1,
    name: "Receipt",
    quantity: 1,
    unitPrice: 100,
    totalPrice: 100,
  },
}));
vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useMemo: (fn: () => unknown) => fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data:
      queryKey.join(":") === financeKeys.transactions.join(":")
        ? [mock.transaction]
        : queryKey.join(":") === financeKeys.invoices.join(":")
          ? [mock.invoice]
          : queryKey.join(":") === financeKeys.invoiceItems.join(":")
            ? [mock.item]
            : [
                {
                  id: 2,
                  name: "Transferencias",
                  type: "expense",
                  isSystem: true,
                },
              ],
    isLoading: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@finance/lib/api", () => ({ useApi: () => mock }));
vi.mock("@finance/hooks/useAuthReady", () => ({ useAuthReady: () => true }));
vi.mock("@finance/hooks/useAccounts", () => ({
  useAccounts: () => ({ accounts: [] }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), warning: vi.fn() } }));

beforeEach(() => {
  vi.clearAllMocks();
  mock.post.mockImplementation((path) =>
    Promise.resolve({ id: path === "/transactions" ? 8 : 2 }),
  );
  mock.put.mockResolvedValue({});
  mock.delete.mockResolvedValue({});
});

const rates = { trm: 4500, eurToUsd: 1.1, secondaryCurrency: "COP" as const };
const data = {
  merchant: "My account",
  date: "2026-09-01",
  currency: "USD" as const,
  categoryId: 2,
  items: [{ name: "Receipt", quantity: 1, unitPrice: 100 }],
};

describe("Finance invoice transfer direction", () => {
  it("creates an incoming transfer receipt as a credit", async () => {
    await useInvoices(rates).addInvoice({ ...data, transactionType: "income" });
    expect(mock.post).toHaveBeenCalledWith(
      "/transactions",
      expect.objectContaining({ type: "transfer", flowDirection: "inflow" }),
    );
  });
  it("carries the recorded direction to the invoice editor", () => {
    expect(useInvoices(rates).invoices[0]).toMatchObject({
      transactionType: "transfer",
      transactionFlowDirection: "inflow",
    });
  });
  it("preserves incoming direction and conversion snapshots on metadata edits", async () => {
    const hook = useInvoices(rates);
    await hook.updateInvoice(
      1,
      { ...data, merchant: "Renamed" },
      hook.invoices[0]!,
    );
    expect(mock.put).toHaveBeenCalledWith(
      "/transactions/7",
      expect.objectContaining({ type: "transfer", flowDirection: "inflow" }),
    );
    const [, update] = mock.put.mock.calls.find(
      ([path]) => path === "/transactions/7",
    )!;
    expect(update).not.toHaveProperty("amountInBase");
    expect(update).not.toHaveProperty("trm");
  });
  it("changes a transfer receipt to debit when explicitly selected", async () => {
    const hook = useInvoices(rates);
    await hook.updateInvoice(
      1,
      { ...data, transactionType: "expense" },
      hook.invoices[0]!,
    );
    expect(mock.put).toHaveBeenCalledWith(
      "/transactions/7",
      expect.objectContaining({ type: "transfer", flowDirection: "outflow" }),
    );
  });
});
