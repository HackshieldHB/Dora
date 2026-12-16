const EDITABLE = new Set(["DRAFT", "PROCESSED", "NEEDS_REVISION"]);

export function periodRestriction(status: string, payslipPublished: boolean) {
  if (payslipPublished) return "Payslips for this period are already published.";
  if (status === "SUBMITTED") return "This payroll period is waiting for approval.";
  if (status === "APPROVED") return "This payroll period is already approved.";
  if (status === "LOCKED") return "This payroll period is finalized.";
  if (EDITABLE.has(status)) return null;
  return "This payroll period cannot be changed or deleted because it is in approval or its payroll data is finalized.";
}

export function periodChangeAffectsPay(
  before: { kind: string; startDate: string; endDate: string },
  after: { kind: string; startDate: string; endDate: string },
) {
  return before.kind !== after.kind || before.startDate !== after.startDate || before.endDate !== after.endDate;
}

export function canEditPayroll(status: string, preparerId: string, userId: string) {
  if (!EDITABLE.has(status)) return false;
  return !preparerId || preparerId === userId;
}

export function canSubmitPayroll(status: string, needsRecalc: boolean) {
  return (status === "PROCESSED" || status === "NEEDS_REVISION") && !needsRecalc;
}

export function componentBefore(listed: number, applied: number, pending: number) {
  return Math.max(0, listed - applied) + applied + pending;
}
