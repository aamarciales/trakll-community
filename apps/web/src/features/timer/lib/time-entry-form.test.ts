import { describe, expect, it } from "vitest";
import {
  fromLocalInput,
  toDateInput,
  toLocalInput,
  toTimeInput,
} from "./time-entry-form";

describe("time entry timestamp editing", () => {
  it("preserves a 119-second session and milliseconds on metadata-only edits", () => {
    const start = new Date(2026, 8, 5, 14, 0, 1, 531).getTime();
    const end = start + 119_000;
    expect(fromLocalInput(toLocalInput(start), start)).toBe(start);
    expect(fromLocalInput(toLocalInput(end), end)).toBe(end);
    expect(
      (fromLocalInput(toLocalInput(end), end) -
        fromLocalInput(toLocalInput(start), start)) /
        1000,
    ).toBe(119);
  });

  it("retains independent start and end dates for an overnight session", () => {
    const start = new Date(2026, 8, 4, 23, 30, 22).getTime();
    const end = new Date(2026, 8, 5, 0, 30, 22).getTime();
    expect(toDateInput(start)).not.toBe(toDateInput(end));
    expect(
      fromLocalInput(`${toDateInput(end)}T${toTimeInput(end)}`, end) -
        fromLocalInput(`${toDateInput(start)}T${toTimeInput(start)}`, start),
    ).toBe(3600_000);
  });

  it("applies an explicitly edited second while keeping the other instant unchanged", () => {
    const start = new Date(2026, 8, 5, 14, 0, 1).getTime();
    const end = new Date(2026, 8, 5, 14, 1, 59).getTime();
    const edited = `${toDateInput(end)}T14:02:12`;
    expect(
      fromLocalInput(edited, end) - fromLocalInput(toLocalInput(start), start),
    ).toBe(131_000);
    expect(fromLocalInput("")).toBeNaN();
  });
});
