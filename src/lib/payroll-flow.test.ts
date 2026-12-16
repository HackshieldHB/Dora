import { describe, expect, it } from "vitest";
import { periodChangeAffectsPay, periodRestriction } from "./payroll-flow";

describe("payroll period changes", () => {
  it("allows draft, processed, and returned periods until payslips are published", () => {
    expect(periodRestriction("DRAFT", false)).toBeNull();
    expect(periodRestriction("PROCESSED", false)).toBeNull();
    expect(periodRestriction("NEEDS_REVISION", false)).toBeNull();
    expect(periodRestriction("DRAFT", true)).toBeTruthy();
  });

  it("blocks approval, approved, and locked periods", () => {
    expect(periodRestriction("SUBMITTED", false)).toBeTruthy();
    expect(periodRestriction("APPROVED", false)).toBeTruthy();
    expect(periodRestriction("LOCKED", false)).toBeTruthy();
  });

  it("treats kind and dates as calculation changes, and the name as administrative", () => {
    const before = { kind: "REGULAR", startDate: "2026-11-01", endDate: "2026-11-30" };
    expect(periodChangeAffectsPay(before, { ...before, kind: "THR" })).toBe(true);
    expect(periodChangeAffectsPay(before, { ...before, startDate: "2026-11-02" })).toBe(true);
    expect(periodChangeAffectsPay(before, { ...before, endDate: "2026-11-29" })).toBe(true);
    expect(periodChangeAffectsPay(before, before)).toBe(false);
  });
});
