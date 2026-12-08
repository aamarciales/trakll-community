import { describe, expect, it } from "vitest";
import { queryKeys } from "../../../lib/query-keys";
import { financeKeys } from "./query-keys";

describe("financeKeys", () => {
  it("namespaces colliding keys away from Track", () => {
    expect(financeKeys.invoices[0]).toBe("finance");
    expect(financeKeys.settings[0]).toBe("finance");
    expect(financeKeys.dashboard[0]).toBe("finance");
    expect(financeKeys.goals[0]).toBe("finance");

    expect(financeKeys.invoices).not.toEqual(queryKeys.invoices);
    expect(financeKeys.settings).not.toEqual(queryKeys.settings);
  });
});
