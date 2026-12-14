import { prisma } from "@/lib/db";
import { hasPerm, type Ctx } from "@/lib/context";

export async function managesKpis(ctx: Ctx) {
  if (hasPerm(ctx, "employees.manage")) return true;
  if (!ctx.employeeId || !ctx.companyId) return false;
  const reports = await prisma.employee.count({ where: { companyId: ctx.companyId, managerId: ctx.employeeId, status: "ACTIVE" } });
  return reports > 0;
}
