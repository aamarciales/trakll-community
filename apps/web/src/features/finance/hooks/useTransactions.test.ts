import { beforeEach, describe, expect, it, vi } from "vitest";
import { financeKeys } from "@finance/lib/query-keys";
import { useTransactions } from "./useTransactions";

const mock = vi.hoisted(() => ({
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  transaction: {
    id: 7,
    date: "2026-09-01",
    type: "expense",
    concept: "Purchase",
    categoryId: 1,
    amount: 100,
    currency: "USD",
    trm: 4000,
    amountInBase: 100,
    amountInSecondary: 400000,
    accountId: "cop-account",
    accountAmount: 400000,
    createdAt: "",
    updatedAt: "",
  },
}));
vi.mock("react", () => ({ useMemo: (fn: () => unknown) => fn() }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    data:
      queryKey.join(":") === financeKeys.transactions.join(":")
        ? [mock.transaction]
        : [],
    isLoading: false,
  }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: ({
    mutationFn,
  }: {
    mutationFn: (data: unknown) => unknown;
  }) => ({ mutateAsync: mutationFn }),
}));
vi.mock("@finance/lib/api", () => ({ useApi: () => mock }));
vi.mock("@finance/hooks/useAuthReady", () => ({ useAuthReady: () => true }));
vi.mock("@finance/hooks/useAccounts", () => ({
  useAccounts: () => ({ accounts: [{ id: "cop-account", currency: "COP" }] }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mock.post.mockResolvedValue({ id: 8 });
  mock.put.mockResolvedValue({});
});

const rates = { trm: 3900, eurToUsd: 1.1, secondaryCurrency: "COP" as const };

describe("transaction conversion writes", () => {
  it("uses the entered rate instead of the fetched daily rate when creating", async () => {
    await useTransactions({}, rates).addTransaction({
      date: "2026-09-01",
      type: "expense",
      concept: "Purchase",
      categoryId: 1,
      amount: 100,
      currency: "USD",
      trm: 4500,
      accountId: "cop-account",
    });
    expect(mock.post).toHaveBeenCalledWith(
      "/transactions",
      expect.objectContaining({
        amount: 100,
        trm: 4500,
        amountInBase: 100,
        amountInSecondary: 450000,
        accountAmount: 450000,
      }),
    );
  });
  it("recomputes equivalents and account movement for a rate-only edit", async () => {
    await useTransactions({}, rates).updateTransaction(7, { trm: 5000 });
    expect(mock.put).toHaveBeenCalledWith(
      "/transactions/7",
      expect.objectContaining({
        trm: 5000,
        amountInBase: 100,
        amountInSecondary: 500000,
        accountAmount: 500000,
      }),
    );
  });
  it("keeps historical conversion snapshots on metadata-only edits", async () => {
    await useTransactions({}, rates).updateTransaction(7, {
      concept: "Updated description",
    });
    expect(mock.put).toHaveBeenCalledWith("/transactions/7", {
      concept: "Updated description",
    });
  });
  it("derives the effective rate from an explicitly entered bank amount", async () => {
    await useTransactions({}, rates).updateTransaction(7, {
      actualAmount: 420000,
    });
    expect(mock.put).toHaveBeenCalledWith(
      "/transactions/7",
      expect.objectContaining({
        trm: 4200,
        accountAmount: 420000,
        amountInSecondary: 420000,
      }),
    );
  });
});
