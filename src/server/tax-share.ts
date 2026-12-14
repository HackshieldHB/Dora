import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { hasPerm, type Ctx } from "@/lib/context";
import { effectiveCompanyPercent } from "@/lib/domain";
import { requireCompany } from "./scope";

function percent(value: number) {
  const next = Math.round(value);
  if (next < 0 || next > 100) throw new Error("The tax share must be between 0 and 100.");
  return next;
}

export async function taxShareState(companyId: string, asOf: string) {
  const [policy, rows, employees] = await Promise.all([
    prisma.taxShareDefault.findUnique({ where: { companyId } }),
    prisma.employeeTaxShare.findMany({ where: { companyId } }),
    prisma.employee.findMany({
      where: { companyId },
      orderBy: { fullName: "asc" },
      select: { id: true, employeeCode: true, fullName: true, department: { select: { name: true } }, position: { select: { name: true } } },
    }),
  ]);
  const byEmployee = new Map(rows.map((row) => [row.employeeId, row]));
  const companyPercent = policy?.companyPercent ?? 0;
  const companyFrom = policy?.effectiveFrom ?? "";
  return {
    companyPercent,
    effectiveFrom: companyFrom,
    employees: employees.map((employee) => {
      const row = byEmployee.get(employee.id) ?? null;
      const applied = effectiveCompanyPercent({ asOf, companyPercent, companyFrom, employee: row });
      const individual = Boolean(row && row.mode !== "DEFAULT");
      return {
        id: employee.id,
        code: employee.employeeCode,
        name: employee.fullName,
        department: employee.department?.name ?? "",
        position: employee.position?.name ?? "",
        mode: row?.mode ?? "DEFAULT",
        companyPercent: individual ? (row?.mode === "COMPANY" ? 100 : row?.mode === "EMPLOYEE" ? 0 : row?.companyPercent ?? 0) : companyPercent,
        appliedPercent: applied,
        effectiveFrom: individual ? row?.effectiveFrom ?? "" : companyFrom,
        source: individual ? "Individual setting" : "Company default",
      };
    }),
  };
}

export async function companyTaxPercentFor(companyId: string, employeeId: string, asOf: string) {
  const [policy, row] = await Promise.all([
    prisma.taxShareDefault.findUnique({ where: { companyId } }),
    prisma.employeeTaxShare.findUnique({ where: { employeeId } }),
  ]);
  return effectiveCompanyPercent({
    asOf,
    companyPercent: policy?.companyPercent ?? 0,
    companyFrom: policy?.effectiveFrom ?? "",
    employee: row,
  });
}

export async function saveTaxShareDefault(ctx: Ctx, input: { companyPercent: number; effectiveFrom: string; note: string }) {
  if (!hasPerm(ctx, "tax.configure")) throw new Error("You do not have permission to edit tax settings.");
  const companyId = requireCompany(ctx);
  if (!input.effectiveFrom) throw new Error("Choose the date this tax share starts.");
  const companyPercent = percent(input.companyPercent);
  const current = await prisma.taxShareDefault.findUnique({ where: { companyId } });
  await prisma.taxShareDefault.upsert({
    where: { companyId },
    update: { companyPercent, effectiveFrom: input.effectiveFrom },
    create: { companyId, companyPercent, effectiveFrom: input.effectiveFrom },
  });
  await audit(ctx, "tax.share", "TaxShareDefault", companyId, JSON.stringify({
    kind: "default",
    name: "",
    before: current?.companyPercent ?? 0,
    after: companyPercent,
    effectiveFrom: input.effectiveFrom,
    note: input.note,
  }));
  return "Company tax share saved. Individual settings stay as they are.";
}

export async function saveEmployeeTaxShare(ctx: Ctx, input: { employeeId: string; mode: string; companyPercent: number; effectiveFrom: string; note: string }) {
  if (!hasPerm(ctx, "tax.configure")) throw new Error("You do not have permission to edit tax settings.");
  const companyId = requireCompany(ctx);
  if (!input.effectiveFrom) throw new Error("Choose the date this tax share starts.");
  const employee = await prisma.employee.findFirst({ where: { id: input.employeeId, companyId }, select: { id: true, fullName: true } });
  if (!employee) throw new Error("Employee not found.");
  const mode = input.mode === "EMPLOYEE" || input.mode === "COMPANY" || input.mode === "SHARED" ? input.mode : "DEFAULT";
  const companyPercent = mode === "COMPANY" ? 100 : mode === "EMPLOYEE" || mode === "DEFAULT" ? 0 : percent(input.companyPercent);
  const current = await prisma.employeeTaxShare.findUnique({ where: { employeeId: employee.id } });
  const policy = await prisma.taxShareDefault.findUnique({ where: { companyId } });
  const before = !current || current.mode === "DEFAULT" ? policy?.companyPercent ?? 0 : current.mode === "COMPANY" ? 100 : current.mode === "SHARED" ? current.companyPercent : 0;
  await prisma.employeeTaxShare.upsert({
    where: { employeeId: employee.id },
    update: { mode, companyPercent, effectiveFrom: input.effectiveFrom },
    create: { companyId, employeeId: employee.id, mode, companyPercent, effectiveFrom: input.effectiveFrom },
  });
  await audit(ctx, "tax.share", "EmployeeTaxShare", employee.id, JSON.stringify({
    kind: "employee",
    name: employee.fullName,
    before,
    after: mode === "DEFAULT" ? null : companyPercent,
    effectiveFrom: input.effectiveFrom,
    note: input.note,
  }));
  return "Employee tax share saved.";
}
