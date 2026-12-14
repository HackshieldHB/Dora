import { Tx, TInput, TTextarea } from "@/components/locale";
import { hasPerm, requirePerm } from "@/lib/context";
import { prisma } from "@/lib/db";
import { employeeWhere } from "@/server/scope";
import { meetingAction } from "@/app/actions";
import { assessmentPeriodOf, kpiAchievement, kpiCountsTowardWeight } from "@/lib/domain";
import { Banner, PageTitle, Status } from "@/components/ui";
import { OfficialKpiForm } from "@/components/official-kpi-form";
import { AssignedKpiTable, type AssignedKpiRow } from "@/components/assigned-kpi";
import { currentMonth } from "@/lib/format";

export default async function GoalsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; period?: string; kpi?: string }> }) {
  const ctx = await requirePerm("employees.view");
  const params = await searchParams;
  const people = await prisma.employee.findMany({ where: { ...employeeWhere(ctx), status: "ACTIVE" }, orderBy: { fullName: "asc" } });
  const me = ctx.employeeId ? people.find((person) => person.id === ctx.employeeId) || await prisma.employee.findUnique({ where: { id: ctx.employeeId } }) : null;
  const ids = people.map((person) => person.id);
  const directReports = ctx.employeeId && ctx.companyId ? await prisma.employee.findMany({ where: { companyId: ctx.companyId, managerId: ctx.employeeId, status: "ACTIVE" }, orderBy: { fullName: "asc" } }) : [];
  const reports = directReports.filter((person) => !me?.departmentId || person.departmentId === me.departmentId);
  const notes = directReports.length === 0 ? [] : await prisma.oneOnOne.findMany({ where: { employeeId: { in: directReports.map((person) => person.id) } }, include: { employee: true }, orderBy: { meetingDate: "desc" }, take: 12 });
  let approverName = "";
  let approverBlock = "";
  if (me?.managerId) {
    const boss = await prisma.user.findFirst({ where: { employeeId: me.managerId, companyId: me.companyId, status: "ACTIVE" }, include: { role: true, employee: true } });
    let permissions: string[] = [];
    if (boss) { try { const parsed = JSON.parse(boss.role.permissions) as unknown; permissions = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []; } catch { permissions = []; } }
    if (!boss) approverBlock = "No active direct supervisor is available to approve this KPI.";
    else if (boss.id === ctx.userId) approverBlock = "You cannot approve your own KPI.";
    else if (!permissions.includes("approvals.act")) approverBlock = "The direct supervisor does not have permission to approve a KPI. A company admin can grant Approve requests on that role.";
    else approverName = boss.employee?.fullName || boss.email;
  } else if (reports.length) approverBlock = "Submit for approval needs a direct supervisor on your employee record.";
  const manages = directReports.length > 0 || hasPerm(ctx, "employees.manage");
  const goals = !manages || ids.length === 0 ? [] : await prisma.goal.findMany({
    where: { companyId: ctx.companyId || "", approvalStatus: "", OR: [{ employeeId: { in: ids } }, { departmentId: { in: people.map((person) => person.departmentId).filter((id): id is string => Boolean(id)) } }] },
    include: { employee: true },
    orderBy: { createdAt: "desc" },
  });
  const tracked = await prisma.goal.findMany({
    where: {
      companyId: ctx.companyId || "",
      approvalStatus: { not: "" },
      OR: [
        { assignedById: ctx.employeeId || "__none__" },
        { approverId: ctx.userId, NOT: { approvalStatus: "DRAFT" } },
        ...(hasPerm(ctx, "employees.manage") && ids.length ? [{ employeeId: { in: ids }, approvalStatus: "DRAFT" }] : []),
      ],
    },
    include: { employee: { include: { department: true } } },
    orderBy: { createdAt: "desc" },
  });
  const makerIds = [...new Set(tracked.map((goal) => goal.assignedById).filter(Boolean))];
  const approverIds = [...new Set(tracked.map((goal) => goal.approverId).filter(Boolean))];
  const [makers, approvers] = await Promise.all([
    makerIds.length ? prisma.employee.findMany({ where: { id: { in: makerIds } }, select: { id: true, fullName: true } }) : [],
    approverIds.length ? prisma.user.findMany({ where: { id: { in: approverIds } }, select: { id: true, email: true, employee: { select: { fullName: true } } } }) : [],
  ]);
  const makerName = new Map(makers.map((person) => [person.id, person.fullName]));
  const approverById = new Map(approvers.map((user) => [user.id, user.employee?.fullName || user.email]));
  const weightSlices = tracked.filter(kpiCountsTowardWeight).map((goal) => ({ id: goal.id, employeeId: goal.employeeId, period: assessmentPeriodOf(goal), weight: goal.weight }));
  const kpiRows: AssignedKpiRow[] = tracked.map((goal) => ({
    id: goal.id,
    employeeId: goal.employeeId,
    employeeName: goal.employee.fullName,
    department: goal.employee.department?.name || "",
    title: goal.title,
    metric: goal.metric,
    target: goal.target,
    current: goal.current,
    unit: goal.unit,
    weight: goal.weight,
    direction: goal.direction,
    startDate: goal.startDate,
    endDate: goal.endDate,
    assessmentPeriod: goal.assessmentPeriod,
    score: goal.score,
    evalStatus: goal.evalStatus,
    approvalStatus: goal.approvalStatus,
    status: goal.status,
    progressNote: goal.progressNote,
    feedback: goal.feedback,
    decisionNote: goal.decisionNote,
    assignedBy: makerName.get(goal.assignedById) || "",
    approver: approverById.get(goal.approverId) || "",
    canRevise: goal.assignedById === ctx.employeeId && (goal.approvalStatus === "DRAFT" || goal.approvalStatus === "RETURNED"),
    canReview: goal.assignedById === ctx.employeeId && (goal.evalStatus === "SUBMITTED" || goal.evalStatus === "EVAL_RETURNED"),
    canDecide: goal.approverId === ctx.userId && goal.approvalStatus === "PENDING" && goal.assignedById !== ctx.employeeId,
    canFinalize: goal.approverId === ctx.userId && goal.evalStatus === "PENDING_FINAL" && goal.assignedById !== ctx.employeeId,
  }));
  if (!manages) {
    return (
      <div>
        <PageTitle title="Goals & KPI" subtitle="Create an official KPI for someone who reports directly to you in the same division. Save a draft, then submit it to your own manager. The employee sees it after approval." />
        <div className="card"><Tx text={"This page is for managing KPIs. Your assigned KPI is in My Goals."} /></div>
      </div>
    );
  }
  return (
    <div>
      <PageTitle title="Goals & KPI" subtitle="Create an official KPI for someone who reports directly to you in the same division. Save a draft, then submit it to your own manager. The employee sees it after approval." />
      <Banner ok={params.ok} error={params.error} />
      {reports.length === 0 ? <div className="card" style={{ marginBottom: 14 }}><p className="hint"><Tx text={"You can create an official KPI only for an active employee who reports directly to you in the same division."} /></p></div> : (
        <OfficialKpiForm people={reports.map((person) => ({ id: person.id, fullName: person.fullName }))} weights={weightSlices} month={currentMonth()} approverName={approverName} approverBlock={approverBlock} />
      )}
      <AssignedKpiTable rows={kpiRows} weights={weightSlices} month={currentMonth()} locale={ctx.locale} focus={{ period: params.period || "", kpi: params.kpi || "" }} />
      <div className="card table-wrap">
        <table>
          <thead><tr><th><Tx text={"Who"} /></th><th><Tx text={"Goal"} /></th><th><Tx text={"Progress"} /></th><th><Tx text={"Period"} /></th><th><Tx text={"Status"} /></th></tr></thead>
          <tbody>
            {goals.length === 0 ? <tr><td colSpan={5}><Tx text={"No goals in this scope."} /></td></tr> : goals.map((goal) => (
              <tr key={goal.id}>
                <td>{goal.departmentId ? "Team" : goal.employee.fullName}</td>
                <td>{goal.title}<span className="hint"> {goal.metric}</span></td>
                <td>{goalPercent(goal)}</td>
                <td>{goal.startDate} – {goal.endDate}</td>
                <td><Status value={goal.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {directReports.length ? (
        <form action={meetingAction} className="card stack-form" style={{ marginTop: 14 }}>
          <p className="section-label"><Tx text={"1-on-1 note"} /></p>
          <p className="hint"><Tx text={"Only for someone who reports to you. They can read the note. It is not a score and it does not change pay."} /></p>
          <label className="field"><Tx text={"Person"} /><select name="employeeId">{directReports.map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}</select></label>
          <label className="field"><Tx text={"Meeting date"} /><TInput name="meetingDate" type="date" required max={new Date().toISOString().slice(0, 10)} /></label>
          <label className="field"><Tx text={"Note"} /><TTextarea name="note" required /></label>
          <button className="btn" type="submit"><Tx text={"Save note"} /></button>
        </form>
      ) : null}
      {notes.length ? <div className="card" style={{ marginTop: 14 }}>{notes.map((note) => <p className="record" key={note.id}><strong>{note.employee.fullName} · {note.meetingDate}</strong><span>{note.note}</span></p>)}</div> : null}
    </div>
  );
}

function goalPercent(goal: { direction: string; target: number; current: number }) {
  const value = Math.round(kpiAchievement(goal.direction || "HIGHER", goal.target, goal.current) * 100) / 100;
  return `${Number.isInteger(value) ? value.toFixed(0) : value.toFixed(2)}%`;
}
