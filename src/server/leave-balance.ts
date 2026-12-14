import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cappedLeaveAllowance, carryIn, leaveBalanceKind, leaveRemaining, policyEntitled, quotaLeaveEligible } from "@/lib/domain";
import { todayJakarta } from "@/lib/format";
import { ensureLeaveCatalog } from "@/server/leave-catalog";

export type LeaveLine = {
  leaveTypeId: string;
  leaveTypeName: string;
  kind: "periodic" | "event" | "open";
  unit: "day" | "calendar";
  quota: number | null;
  used: number;
  remaining: number | null;
  status: "entitled" | "ineligible" | "rules" | "open";
};

export type LeavePerson = {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  departmentId: string;
  department: string;
  position: string;
  lines: LeaveLine[];
};

const ACTIVE = ["ACTIVE", "PENDING OFFBOARDING"];

function roundDays(value: number) {
  return Math.round(value * 100) / 100;
}

function asOfFor(year: number, today: string) {
  const current = Number(today.slice(0, 4));
  if (year === current) return today;
  if (year < current) return `${year}-12-31`;
  return today;
}

export async function leaveMonitor(input: { companyId: string; where: Prisma.EmployeeWhereInput; year: number }) {
  const today = todayJakarta();
  const currentYear = Number(today.slice(0, 4));
  const year = input.year;
  const asOf = asOfFor(year, today);
  if ((await prisma.leaveType.count({ where: { companyId: input.companyId } })) === 0) {
    await ensureLeaveCatalog(prisma, input.companyId);
  }
  const [employees, types, departments] = await Promise.all([
    prisma.employee.findMany({
      where: { AND: [input.where, { status: { in: ACTIVE } }] },
      select: {
        id: true,
        fullName: true,
        employeeCode: true,
        joinDate: true,
        departmentId: true,
        department: { select: { name: true } },
        position: { select: { name: true } },
      },
      orderBy: { fullName: "asc" },
    }),
    prisma.leaveType.findMany({ where: { companyId: input.companyId }, orderBy: { name: "asc" } }),
    prisma.department.findMany({ where: { companyId: input.companyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const employeeIds = employees.map((employee) => employee.id);
  const typeIds = types.map((type) => type.id);
  const [balances, approved] = employeeIds.length === 0 || typeIds.length === 0
    ? [[], []] as const
    : await Promise.all([
      prisma.leaveBalance.findMany({ where: { employeeId: { in: employeeIds }, leaveTypeId: { in: typeIds }, year: { in: [year, year - 1, 0] } } }),
      prisma.leaveRequest.findMany({
        where: { employeeId: { in: employeeIds }, leaveTypeId: { in: typeIds }, status: "APPROVED" },
        select: { employeeId: true, leaveTypeId: true, startDate: true, days: true },
      }),
    ]);
  const balanceKey = (employeeId: string, leaveTypeId: string, balanceYear: number) => `${employeeId}|${leaveTypeId}|${balanceYear}`;
  const stored = new Map(balances.map((row) => [balanceKey(row.employeeId, row.leaveTypeId, row.year), row]));
  const people: LeavePerson[] = [];
  for (const employee of employees) {
    const lines: LeaveLine[] = [];
    for (const type of types) {
      const kind = leaveBalanceKind(type);
      const cap = cappedLeaveAllowance(type);
      const unit = cap?.calendar ? "calendar" as const : "day" as const;
      const mine = approved.filter((row) => row.employeeId === employee.id && row.leaveTypeId === type.id);
      if (kind === "open") {
        lines.push({
          leaveTypeId: type.id,
          leaveTypeName: type.name,
          kind,
          unit,
          quota: null,
          used: roundDays(mine.reduce((sum, row) => sum + row.days, 0)),
          remaining: null,
          status: "open",
        });
        continue;
      }
      if (type.balanceMode === "NONE" && cap) {
        const ledger = stored.get(balanceKey(employee.id, type.id, 0));
        const used = roundDays(ledger ? ledger.used : mine.reduce((sum, row) => sum + row.days, 0));
        lines.push({
          leaveTypeId: type.id,
          leaveTypeName: type.name,
          kind,
          unit,
          quota: cap.entitled,
          used,
          remaining: roundDays(Math.max(0, cap.entitled - used)),
          status: "rules",
        });
        continue;
      }
      const eligible = quotaLeaveEligible(employee.joinDate, type.minServiceMonths, asOf);
      const existing = stored.get(balanceKey(employee.id, type.id, year));
      const previous = stored.get(balanceKey(employee.id, type.id, year - 1));
      let quota = 0;
      let used = 0;
      if (eligible) {
        const policyQuota = roundDays(policyEntitled({ mode: type.balanceMode, quotaDays: type.quotaDays, quotaPeriod: type.quotaPeriod, accrualRate: type.accrualRate, asOf }));
        const inYear = mine.filter((row) => row.startDate.slice(0, 4) === String(year));
        const monthUsed = roundDays(inYear.filter((row) => row.startDate.startsWith(asOf.slice(0, 7))).reduce((sum, row) => sum + row.days, 0));
        const yearUsed = roundDays(inYear.reduce((sum, row) => sum + row.days, 0));
        if (!existing) {
          const created = await prisma.leaveBalance.upsert({
            where: { employeeId_leaveTypeId_year: { employeeId: employee.id, leaveTypeId: type.id, year } },
            create: { employeeId: employee.id, leaveTypeId: type.id, year, entitled: policyQuota, used: type.quotaPeriod === "MONTHLY" ? monthUsed : yearUsed },
            update: {},
          });
          stored.set(balanceKey(employee.id, type.id, year), created);
          quota = year === currentYear ? policyQuota : created.entitled;
          used = type.quotaPeriod === "MONTHLY" ? monthUsed : created.used;
        } else if (year === currentYear && existing.entitled !== policyQuota) {
          await prisma.leaveBalance.update({ where: { id: existing.id }, data: { entitled: policyQuota } });
          quota = policyQuota;
          used = type.quotaPeriod === "MONTHLY" ? monthUsed : existing.used;
        } else {
          quota = year === currentYear ? policyQuota : existing.entitled;
          used = type.quotaPeriod === "MONTHLY" ? monthUsed : existing.used;
        }
      }
      const remaining = eligible
        ? roundDays(leaveRemaining({
          mode: type.balanceMode,
          entitled: quota,
          used,
          carryIn: type.quotaPeriod === "MONTHLY" ? 0 : carryIn(previous ?? null, type.carryForwardDays),
          expiryMonth: type.expiryMonth,
          expiryDate: type.expiryDate,
          asOf,
        }))
        : 0;
      lines.push({
        leaveTypeId: type.id,
        leaveTypeName: type.name,
        kind,
        unit,
        quota,
        used,
        remaining,
        status: eligible ? (kind === "periodic" ? "entitled" : "rules") : "ineligible",
      });
    }
    people.push({
      employeeId: employee.id,
      employeeName: employee.fullName,
      employeeCode: employee.employeeCode,
      departmentId: employee.departmentId || "",
      department: employee.department?.name || "",
      position: employee.position?.name || "",
      lines,
    });
  }
  return {
    people,
    departments,
    types: types.map((type) => ({ id: type.id, name: type.name })),
  };
}
