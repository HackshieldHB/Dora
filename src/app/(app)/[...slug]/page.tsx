import { Tx, TInput, TTextarea } from "@/components/locale";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { hasPerm, requireUser } from "@/lib/context";
import { lookups } from "@/server/lookups";
import { employeeWhere } from "@/server/scope";
import { ensureLeaveCatalog } from "@/server/leave-catalog";
import { formatIdr, currentMonth, formatLongDate, monthBounds, timeJakarta, todayJakarta } from "@/lib/format";
import { publicHolidays } from "@/lib/holidays";
import { ensureNationalHolidays } from "@/server/holidays";
import { YearCalendar } from "@/components/year-calendar";
import { OvertimePolicyFields } from "@/components/overtime-policy-fields";
import { OvertimeBoard, type OvertimeRow } from "@/components/overtime-board";
import { LeaveBalances } from "@/components/leave-balances";
import { leaveMonitor } from "@/server/leave-balance";
import { permissionLabelList } from "@/lib/permissions";
import { kpiAchievement, ruleDiff, ruleForDate, storedTaxShare } from "@/lib/domain";
import { statutoryRuleLine } from "@/server/payroll";
import { PermissionGrid } from "@/components/permission-grid";
import { RoleAccessEditor } from "@/components/role-access-editor";
import { ResetPasswordButton } from "@/components/reset-password-button";
import { TempPasswordNotice } from "@/components/temp-password-notice";
import { translate } from "@/lib/i18n";
import { Banner, PageTitle, Pipeline, Status } from "@/components/ui";
import { ApprovalHistory } from "@/components/approval-history";
import { BranchWorkspace } from "@/components/branch-workspace";
import { OrgWorkspace } from "@/components/org-workspace";
import { SalaryComponents } from "@/components/salary-components";
import { PayLines } from "@/components/pay-lines";
import { PayrollDashboard } from "@/components/payroll-dashboard";
import { ChoiceButtons } from "@/components/choice-buttons";
import { canEditPayroll, canSubmitPayroll } from "@/lib/payroll-flow";
import { WorkflowBoard } from "@/components/workflow-board";
import { BpjsWorkspace, type MemberRow } from "@/components/bpjs-workspace";
import { Pph21Workspace } from "@/components/pph21-workspace";
import { bpjsProgram } from "@/lib/bpjs-catalog";
import { companyParameterChanges, recordedRuleChanges } from "@/lib/rule-changes";
import { loadPph21Rows } from "@/server/pph21-table";
import { taxShareState } from "@/server/tax-share";
import { KpiToggle } from "@/components/kpi-toggle";
import { AttendancePhoto } from "@/components/attendance-photo";

const STATUS_WORDS = new Set(["ACTIVE", "DRAFT", "PENDING OFFBOARDING", "INACTIVE", "PENDING", "APPROVED", "REJECTED", "RETURNED", "NEEDS_REVISION", "LOCKED", "PROCESSED", "SUBMITTED", "PRESENT", "LATE", "ABSENT", "EARLY", "APPROVED_LEAVE", "MISSING_CLOCK_OUT", "PENDING_REVIEW", "REVIEWED", "NEEDS_CHECK", "DISABLED", "CANCELLED", "CANCELED"]);
import { LeavePolicyEditor } from "@/components/leave-policy";
import { ShiftBoard } from "@/components/shift-board";
import {
  adjustmentAction, adjustmentPeriodAction, attendancePolicyAction, companyAction,
  correctionAction, delegationAction, extraAction, finalizeAction, holidayAction, jointHolidayAction, leaveCancelDecisionAction, claimDecisionAction,
  leaveDecisionAction, leaveTypeAction, overtimeDecisionAction, overtimePolicyAction, deleteShiftAction, deleteScheduleAction,
  payrollDecisionAction, periodAction, platformRuleAction, processAction, profileDecisionAction, offsiteDecisionAction, loanDecisionAction, kpiDecisionAction, kpiEvalDecisionAction, swapDecisionAction, timesheetDecisionAction,
  publishAction, resendPayslipAction, roleAction, scheduleAction, securityAction, shiftAction, submitPayrollAction, checkRegulatoryAction, decideRuleAction,
  tenantAction, userAction,
} from "@/app/actions";

function locationLabel(value: string) {
  if (value === "CLEAR") return "No indication detected";
  if (value === "SUSPECTED") return "Possible location manipulation";
  if (value === "UNVERIFIED") return "Could not be verified";
  return "";
}

function photoCell(photoId: string, check: string) {
  const label = locationLabel(check);
  return <td><AttendancePhoto src={photoId ? `/api/files/${photoId}` : ""} />{label ? <div className="hint"><Tx text={label} /></div> : null}</td>;
}

export default async function ModulePage({ params, searchParams }: { params: Promise<{ slug?: string[] }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const ctx = await requireUser();
  const { slug = [] } = await params;
  const query = await searchParams;
  const key = slug.join("/");
  const companyId = ctx.companyId || "";
  const data = companyId ? await lookups(companyId) : null;
  const banner = <Banner ok={query.ok} error={query.error} />;

  if (key === "organization" && hasPerm(ctx, "organization.view")) {
    const company = await prisma.company.findUnique({ where: { id: companyId } });
    return <div><PageTitle title="Company Profile" />{banner}{company && hasPerm(ctx, "organization.manage") ? <form action={companyAction} className="card stack-form"><label className="field"><Tx text={"Name"} /><TInput name="name" defaultValue={company.name} /></label><label className="field"><Tx text={"Legal name"} /><TInput name="legalName" defaultValue={company.legalName} /></label><label className="field"><Tx text={"NPWP"} /><TInput name="npwp" defaultValue={company.npwp} /></label><label className="field"><Tx text={"Address"} /><TTextarea name="address" defaultValue={company.address} /></label><label className="field"><Tx text={"Phone"} /><TInput name="phone" defaultValue={company.phone} /></label><label className="field"><Tx text={"Email"} /><TInput name="email" defaultValue={company.email} /></label><label><TInput name="prorateSalary" type="checkbox" value="true" defaultChecked={company.prorateSalary} /> <Tx text={"Prorate basic salary by days employed in the period"} /></label><button className="btn"><Tx text={"Save"} /></button></form> : <div className="card facts"><div><dt><Tx text={"Name"} /></dt><dd>{company?.name}</dd></div><div><dt><Tx text={"Address"} /></dt><dd>{company?.address || "—"}</dd></div></div>}</div>;
  }
  if (key === "organization/branches" && data && hasPerm(ctx, "organization.view")) {
    return <div><PageTitle title="Branch & Work Location" subtitle="A branch is the parent. Each work location belongs to one branch." />{banner}<BranchWorkspace branches={data.branches} locations={data.locations} selectedId={query.branch || ""} canManage={hasPerm(ctx, "organization.manage")} /></div>;
  }
  if ((key === "organization/manage" || key === "organization/departments" || key === "organization/positions" || key === "organization/structure") && data && hasPerm(ctx, "organization.view")) {
    const tab = key.endsWith("positions") || query.tab === "positions" ? "positions" : key.endsWith("structure") || query.tab === "structure" ? "structure" : query.tab === "levels" ? "levels" : "divisions";
    return <div><PageTitle title="Organization Management" subtitle="Divisions, positions, and the reporting line stay separate. The chart reads the direct supervisor already stored for each person." />{banner}<OrgWorkspace tab={tab} locale={ctx.locale} canManage={hasPerm(ctx, "organization.manage")} departments={data.departments} levels={data.levels} positions={data.positions.map((row) => ({ id: row.id, name: row.name, levelId: row.levelId || "", levelName: row.level?.name || "", levelActive: row.level?.active ?? true }))} people={data.employees.map((row) => ({ id: row.id, fullName: row.fullName, managerId: row.managerId, department: data.departments.find((item) => item.id === row.departmentId)?.name || "", position: data.positions.find((item) => item.id === row.positionId)?.name || "" }))} /></div>;
  }
  if (key === "attendance" && hasPerm(ctx, "attendance.view")) redirect(query.date ? `/attendance/records?date=${query.date}` : "/attendance/records");
  if (key === "attendance/records" && hasPerm(ctx, "attendance.view")) {
    const rows = await prisma.attendanceRecord.findMany({ where: { companyId, employee: employeeWhere(ctx), ...(query.date ? { workDate: query.date } : {}) }, include: { employee: true }, orderBy: { workDate: "desc" }, take: 100 });
    return <div><PageTitle title="Attendance Records" />{banner}<form className="toolbar"><label className="field"><Tx text={"Date"} /><TInput name="date" type="date" defaultValue={query.date || ""} /></label><div className="toolbar-actions"><button className="btn"><Tx text={"Apply"} /></button></div></form><div className="card table-wrap">{rows.length === 0 ? <p><Tx text={"No attendance records."} /></p> : <table><thead><tr><th><Tx text={"Date"} /></th><th><Tx text={"Employee"} /></th><th><Tx text={"Status"} /></th><th><Tx text={"In"} /></th><th><Tx text={"Out"} /></th><th><Tx text={"Where"} /></th><th><Tx text={"Reference"} /></th><th><Tx text={"Late"} /></th><th><Tx text={"Clock-in photo"} /></th><th><Tx text={"Clock-out photo"} /></th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.workDate}</td><td>{row.employee.fullName}</td><td>{row.source === "TRAVEL" ? <Status value="PRESENT" label="Present – Business travel" /> : <Status value={row.status} />}</td><td>{row.clockInAt}</td><td>{row.clockOutAt}</td><td>{row.source === "TRAVEL" ? <Tx text={"Business travel"} /> : row.shiftName || row.source}</td><td>{row.requestId || "—"}</td><td>{row.lateMinutes}</td>{photoCell(row.inPhotoId, row.inLocationCheck)}{photoCell(row.outPhotoId, row.outLocationCheck)}</tr>)}</tbody></table>}</div></div>;
  }
  if (key === "attendance/schedules" && data && (hasPerm(ctx, "attendance.view") || hasPerm(ctx, "attendance.configure"))) {
    const schedules = await prisma.employeeSchedule.findMany({ where: { employee: { companyId } }, include: { employee: true, shift: true } });
    return <div><PageTitle title="Work Schedule & Shift" subtitle="Shift types and employee schedules are managed separately. A shift that ends the next morning stays one attendance record." />{banner}<ShiftBoard tab={query.tab === "shift" ? "shift" : "schedule"} canManage={hasPerm(ctx, "attendance.configure")} shifts={data.shifts} employees={data.employees.map((row) => ({ id: row.id, fullName: row.fullName }))} schedules={schedules.filter((row) => row.shift).map((row) => ({ id: row.id, employeeId: row.employeeId, employeeName: row.employee.fullName, dayOfWeek: row.dayOfWeek, shiftId: row.shiftId || "", shiftName: row.shift?.name || "", startTime: row.shift?.startTime || "", endTime: row.shift?.endTime || "", effectiveStart: row.effectiveStart, effectiveEnd: row.effectiveEnd }))} shiftAction={shiftAction} deleteShiftAction={deleteShiftAction} scheduleAction={scheduleAction} deleteScheduleAction={deleteScheduleAction} /></div>;
  }
  if (key === "attendance/corrections") {
    await requireView(ctx, "attendance.correct");
    const rows = await prisma.attendanceRecord.findMany({ where: { companyId, employee: employeeWhere(ctx), source: { not: "LEAVE" } }, include: { employee: true, corrections: true }, orderBy: { workDate: "desc" }, take: 40 });
    return <div><PageTitle title="Attendance Correction" subtitle="HR records the reason and the before/after values. A date inside a locked payroll period cannot be corrected here." />{banner}<div className="correction-list">{rows.map((row) => <form key={row.id} action={correctionAction} className="card"><TInput type="hidden" name="id" value={row.id} /><strong>{row.employee.fullName} · {row.workDate}</strong><p>{row.corrections.length} previous correction(s)</p><TInput name="clockInAt" type="time" defaultValue={row.clockInAt} /><TInput name="clockOutAt" type="time" defaultValue={row.clockOutAt} /><TInput name="reason" placeholder="Reason" required /><button className="btn"><Tx text={"Save correction"} /></button></form>)}</div></div>;
  }
  if (key === "attendance/policy" && (hasPerm(ctx, "attendance.view") || hasPerm(ctx, "attendance.configure"))) {
    const policy = companyId ? await prisma.attendancePolicy.findUnique({ where: { companyId } }) : null;
    return <div><PageTitle title="Attendance Policy" subtitle="Grace is a company setting. The default is zero because a grace period was not fixed in the concept." />{banner}<form action={attendancePolicyAction} className="card stack-form"><label className="field"><Tx text={"Grace minutes"} /><TInput name="graceMinutes" type="number" defaultValue={policy?.graceMinutes ?? 0} /></label><label className="field"><Tx text={"Penalty amount (IDR)"} /><TInput name="lateDeductionPerMinute" type="number" min={0} defaultValue={policy?.lateDeductionPerMinute ?? 0} /></label><label className="field"><Tx text={"Penalty interval (minutes)"} /><TInput name="lateIntervalMinutes" type="number" min={1} defaultValue={policy?.lateIntervalMinutes ?? 1} /></label><p className="hint"><Tx text={"A full interval is required before that amount is charged. Interval 1 keeps the previous per-minute result."} /></p><label><TInput name="lateCapEnabled" type="checkbox" defaultChecked={policy?.lateCapEnabled ?? false} /> <Tx text={"Enable a daily penalty cap"} /></label><label className="field"><Tx text={"Maximum penalty per day (IDR)"} /><TInput name="lateDailyMax" type="number" min={0} defaultValue={policy?.lateDailyMax ?? 0} /></label>{hasPerm(ctx, "attendance.configure") ? <button className="btn"><Tx text={"Save policy"} /></button> : null}</form></div>;
  }
  if (key === "attendance/holidays" && (hasPerm(ctx, "attendance.view") || hasPerm(ctx, "attendance.self") || hasPerm(ctx, "attendance.configure"))) {
    const year = Number(query.year) || Number(todayJakarta().slice(0, 4));
    if (companyId) await ensureNationalHolidays(prisma, companyId, year);
    const holidays = companyId ? await prisma.holiday.findMany({ where: { companyId, date: { gte: `${year}-01-01`, lte: `${year}-12-31` } }, orderBy: { date: "asc" } }) : [];
    const me = ctx.employeeId ? await prisma.employee.findUnique({ where: { id: ctx.employeeId } }) : null;
    const mates = me?.departmentId
      ? await prisma.employee.findMany({ where: { companyId, departmentId: me.departmentId }, select: { id: true } })
      : me ? [{ id: me.id }] : [];
    const leaveRows = mates.length === 0 ? [] : await prisma.leaveRequest.findMany({
      where: { employeeId: { in: mates.map((mate) => mate.id) }, status: { in: ["PENDING", "APPROVED"] }, startDate: { lte: `${year}-12-31` }, endDate: { gte: `${year}-01-01` } },
      include: { employee: true, leaveType: true },
      orderBy: { startDate: "asc" },
    });
    const official = new Set(publicHolidays(year).days.map((day) => day.date));
    return (
      <div>
        <PageTitle title="Holiday Calendar" subtitle="Red days are national holidays or joint leave. A working day stays black. Leave requested by someone in your division shows on the day and in the list below." />
        {banner}
        <YearCalendar
          year={year}
          holidays={holidays}
          leaves={leaveRows.map((row) => ({ name: row.employee.fullName, start: row.startDate, end: row.endDate, status: row.status, type: translate(ctx.locale, row.leaveType.name) }))}
          companyDates={holidays.filter((holiday) => !official.has(holiday.date))}
        />
        {hasPerm(ctx, "attendance.configure") ? (
          <div className="profile-board" style={{ marginTop: 14 }}>
            <form action={jointHolidayAction} className="card stack-form">
              <p className="section-label"><Tx text={"Count joint leave"} /></p>
              <p className="hint"><Tx text={"Puts this year’s cuti bersama onto the company calendar. Leave requests then skip those dates. A date that already has a company name is left as it is."} /></p>
              <TInput type="hidden" name="year" value={year} />
              <button className="btn" type="submit"><Tx text={"Apply joint leave"} /></button>
            </form>
            <form action={holidayAction} className="card stack-form">
              <p className="section-label"><Tx text={"Company date"} /></p>
              <label className="field"><Tx text={"Date"} /><TInput name="date" type="date" required /></label>
              <label className="field"><Tx text={"Name"} /><TInput name="name" placeholder="Holiday name" required /></label>
              <button className="btn"><Tx text={"Add holiday"} /></button>
            </form>
          </div>
        ) : null}
      </div>
    );
  }
  if (key === "leave") redirect("/leave/requests");
  if (key.startsWith("leave") && (hasPerm(ctx, "leave.view") || hasPerm(ctx, "leave.self") || hasPerm(ctx, "leave.manage"))) return <LeaveModule path={key} companyId={companyId} ctxPerm={ctx} query={query} banner={banner} />;
  if (key === "overtime" || key === "overtime/records" || key === "overtime/calculation") redirect("/overtime/requests");
  if (key.startsWith("overtime")) return <OvertimeModule path={key} companyId={companyId} ctx={ctx} query={query} banner={banner} />;
  if (key.startsWith("payroll")) return <PayrollModule path={key} companyId={companyId} ctx={ctx} query={query} banner={banner} data={data} />;
  if (key.startsWith("tax") || key === "platform/rules") return <TaxModule path={key} companyId={companyId} ctx={ctx} banner={banner} query={query} />;
  if (key.startsWith("approvals") && (hasPerm(ctx, "approvals.view") || hasPerm(ctx, "approvals.act") || hasPerm(ctx, "approvals.delegate"))) return <ApprovalModule path={key} companyId={companyId} ctx={ctx} banner={banner} data={data} query={query} />;
  if (key === "reports" || key.startsWith("reports/")) return <ReportModule path={key} ctx={ctx} query={query} banner={banner} data={data} />;
  if (key.startsWith("settings") || key === "platform/tenants") return <SettingsModule path={key} companyId={companyId} ctx={ctx} query={query} banner={banner} data={data} />;
  notFound();
}

async function requireView(ctx: { permissions: Set<string> }, permission: string) {
  if (!ctx.permissions.has(permission)) {
    const { redirect } = await import("next/navigation");
    redirect(`/forbidden?need=${permission}`);
  }
}

async function LeaveModule({ path, companyId, ctxPerm, query, banner }: { path: string; companyId: string; ctxPerm: Awaited<ReturnType<typeof requireUser>>; query: Record<string, string | undefined>; banner: React.ReactNode }) {
  const requests = await prisma.leaveRequest.findMany({ where: { companyId, employee: employeeWhere(ctxPerm), ...(path === "leave/permission" ? { leaveType: { OR: [{ requiresAttachment: true }, { paid: false }] } } : {}), ...(query.status ? { status: query.status } : {}) }, include: { employee: true, leaveType: true }, orderBy: { createdAt: "desc" } });
  if (path === "leave/policy") {
    if (companyId) await ensureLeaveCatalog(prisma, companyId);
    const types = await prisma.leaveType.findMany({ where: { companyId }, orderBy: { name: "asc" } });
    return <div><PageTitle title="Leave Policy" subtitle="Each leave type keeps its own half-day, attachment, paid, and quota settings. Saving a change does not rewrite requests that were already submitted." />{banner}<LeavePolicyEditor canManage={hasPerm(ctxPerm, "leave.manage")} action={leaveTypeAction} types={types.map((type) => ({ id: type.id, name: type.name, balanceMode: type.balanceMode, quotaDays: type.quotaDays, quotaPeriod: type.quotaPeriod, accrualRate: type.accrualRate, requiresAttachment: type.requiresAttachment, paid: type.paid, allowHalfDay: type.allowHalfDay, carryForwardDays: type.carryForwardDays, expiryDate: type.expiryDate }))} /></div>;
  }
  if (path === "leave/balances") {
    const today = todayJakarta();
    const requested = Number(query.year);
    const year = Number.isInteger(requested) && requested >= 2000 && requested <= 2100 ? requested : Number(today.slice(0, 4));
    const monitored = await leaveMonitor({ companyId, where: employeeWhere(ctxPerm), year });
    return <div><PageTitle title="Leave Balance" subtitle="Monitor leave entitlement and the balance of every employee." />{banner}<LeaveBalances locale={ctxPerm.locale} people={monitored.people} departments={monitored.departments} types={monitored.types} query={query} /></div>;
  }
  const heading = path === "leave/history" ? "Leave History" : path === "leave/requests" ? "Leave Requests" : path === "leave/permission" ? "Permission & Sick Leave" : "Leave Overview";
  return <div><PageTitle title={heading} />{banner}<form className="toolbar"><label className="field"><Tx text={"Status"} /><select name="status" defaultValue={query.status || ""}><option value=""><Tx text={"Any status"} /></option><option value="PENDING"><Tx text={"Pending"} /></option><option value="APPROVED"><Tx text={"Approved"} /></option><option value="REJECTED"><Tx text={"Rejected"} /></option><option value="RETURNED"><Tx text={"Returned"} /></option><option value="CANCELLED"><Tx text={"Cancelled"} /></option></select></label><div className="toolbar-actions"><button className="btn"><Tx text={"Apply"} /></button></div></form><div className="card table-wrap">{requests.length === 0 ? <p><Tx text={"No leave requests in this view."} /></p> : <table><thead><tr><th><Tx text={"Employee"} /></th><th><Tx text={"Type"} /></th><th><Tx text={"Dates"} /></th><th><Tx text={"Days"} /></th><th><Tx text={"Status"} /></th></tr></thead><tbody>{requests.map((row) => <tr key={row.id}><td>{row.employee.fullName}</td><td><Tx text={row.leaveType.name} /></td><td>{row.startDate} – {row.endDate}{row.halfDay ? ` · ${translate(ctxPerm.locale, "Half day")} ${row.halfStart}–${row.halfEnd}` : ""}</td><td>{row.days}</td><td><Status value={row.status} /></td></tr>)}</tbody></table>}</div></div>;
}

function jakartaDay(value: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(value);
}

function spanMinutes(start: string, end: string) {
  const parts = (value: string) => {
    const [hour, minute] = value.split(":").map(Number);
    return (hour || 0) * 60 + (minute || 0);
  };
  let diff = parts(end) - parts(start);
  if (diff < 0) diff += 24 * 60;
  return diff;
}

async function OvertimeModule({ path, companyId, ctx, query, banner }: { path: string; companyId: string; ctx: Awaited<ReturnType<typeof requireUser>>; query: Record<string, string | undefined>; banner: React.ReactNode }) {
  if (!hasPerm(ctx, "overtime.view") && !hasPerm(ctx, "overtime.review") && !hasPerm(ctx, "overtime.configure")) return notFound();
  if (path === "overtime/policy") {
    const policy = await prisma.overtimePolicy.findUnique({ where: { companyId } });
    return <div><PageTitle title="Overtime Policy" subtitle="The hourly divisor and multiplier are company policy fields. They are not a hidden statutory formula." />{banner}<form action={overtimePolicyAction} className="card stack-form"><label><TInput name="allowBefore" type="checkbox" defaultChecked={policy?.allowBefore} /> <Tx text={"Allow request before the shift"} /></label><label><TInput name="allowAfter" type="checkbox" defaultChecked={policy?.allowAfter ?? true} /> <Tx text={"Allow request after the shift"} /></label><OvertimePolicyFields policy={policy} /><label className="field"><Tx text={"Max hours per day"} /><TInput name="maxHoursPerDay" type="number" step="0.5" defaultValue={policy?.maxHoursPerDay ?? 0} /></label><label className="field"><Tx text={"Meal allowance (Rp)"} /><TInput name="mealAllowance" type="number" min={0} defaultValue={policy?.mealAllowance ?? 0} /></label><p className="hint"><Tx text={"Paid once per approved overtime day, as an earning adjustment. Zero means no meal allowance. The pay formula itself does not change."} /></p><label className="field"><Tx text={"Rounding minutes"} /><TInput name="roundingMinutes" type="number" defaultValue={policy?.roundingMinutes ?? 1} /></label><label><TInput name="submitLimitEnabled" type="checkbox" defaultChecked={policy?.submitLimitEnabled ?? false} /> <Tx text={"Enable an overtime submission limit"} /></label><label className="field"><Tx text={"Maximum days after the overtime date"} /><TInput name="submitLimitDays" type="number" min={0} defaultValue={policy?.submitLimitDays ?? 0} /></label>{hasPerm(ctx, "overtime.configure") ? <button className="btn"><Tx text={"Save policy"} /></button> : null}</form></div>;
  }
  const requests = await prisma.overtimeRequest.findMany({
    where: { companyId, employee: employeeWhere(ctx) },
    include: { employee: { select: { fullName: true, employeeCode: true, department: { select: { name: true } } } } },
    orderBy: [{ workDate: "desc" }, { createdAt: "desc" }],
  });
  const requestIds = requests.map((row) => row.id);
  const [attendance, tasks, users] = await Promise.all([
    requestIds.length === 0 ? [] : prisma.attendanceRecord.findMany({ where: { employeeId: { in: [...new Set(requests.map((row) => row.employeeId))] }, workDate: { in: [...new Set(requests.map((row) => row.workDate))] } }, select: { employeeId: true, workDate: true, clockInAt: true, clockOutAt: true } }),
    requestIds.length === 0 ? [] : prisma.approvalTask.findMany({ where: { companyId, module: "OVERTIME", subjectId: { in: requestIds } }, include: { decisions: { orderBy: { createdAt: "asc" } } } }),
    prisma.user.findMany({ where: { companyId }, select: { id: true, employee: { select: { fullName: true } } } }),
  ]);
  const names = new Map(users.map((user) => [user.id, user.employee?.fullName || "Approver"]));
  const clocks = new Map(attendance.map((row) => [`${row.employeeId}|${row.workDate}`, row]));
  const canReview = hasPerm(ctx, "overtime.review");
  const board: OvertimeRow[] = requests.map((row) => {
    const clock = clocks.get(`${row.employeeId}|${row.workDate}`);
    const history = tasks.filter((task) => task.subjectId === row.id).flatMap((task) => task.decisions.map((decision) => `${jakartaDay(decision.createdAt)} · ${names.get(decision.actorId) || decision.actorId} · ${decision.decision}${decision.note ? ` · ${decision.note}` : ""}`));
    const decided = tasks.filter((task) => task.subjectId === row.id).flatMap((task) => task.decisions).at(-1);
    return {
      id: row.id,
      employeeName: row.employee.fullName,
      employeeCode: row.employee.employeeCode,
      department: row.employee.department?.name || "",
      submittedOn: jakartaDay(row.createdAt),
      workDate: row.workDate,
      startTime: row.startTime,
      endTime: row.endTime,
      requestedMinutes: spanMinutes(row.startTime, row.endTime),
      validMinutes: row.validMinutes,
      status: row.status,
      compensationStatus: row.compensationStatus,
      amount: row.compensationStatus === "REVIEWED" ? row.compensationIdr : null,
      reason: row.reason,
      clockIn: clock?.clockInAt || "",
      clockOut: clock?.clockOutAt || "",
      approver: names.get(row.approverId) || "",
      decisionNote: row.decisionNote,
      decidedOn: decided ? jakartaDay(decided.createdAt) : "",
      history,
      payrollNote: row.payrollPeriodId ? "Included in payroll" : "Not posted to payroll yet",
      dayKind: row.dayKind,
      appliedRate: row.appliedRate,
      rateDetail: row.rateDetail,
      reviewNote: row.reviewNote,
      canReview: canReview && row.status === "APPROVED" && row.compensationStatus === "PENDING_REVIEW",
    };
  });
  return <div><PageTitle title="Overtime Requests" subtitle="Monitor overtime requests, approval, and the amount payroll already calculates." />{banner}<OvertimeBoard locale={ctx.locale} rows={board} query={query} /></div>;
}

function StatutoryNote({ line }: { line: Awaited<ReturnType<typeof statutoryRuleLine>> }) {
  if (line.state === "stored" || line.state === "pending") {
    return <p className="hint"><Tx text="Statutory rule" />: {line.code} · {line.name} · <Tx text="Effective from" /> {line.effectiveFrom} · {line.source || <Tx text="No source recorded" />}{line.state === "pending" ? <> · <Tx text="Not yet stored on this payroll." /></> : null}{line.official ? null : <> · <Tx text="This calculation uses a sample rule. It is not verified for official filing." /></>}</p>;
  }
  if (line.state === "missing") return <p className="hint"><Tx text="The stored rule version is missing. The result was not recalculated." /></p>;
  if (line.state === "unrecorded") return <p className="hint"><Tx text="This payroll has no stored rule version. The result was not recalculated." /></p>;
  return <p className="hint"><Tx text="No validated statutory rule is effective for this period." /></p>;
}

function verificationLabel(approvalStatus: string) {
  if (approvalStatus === "APPROVED") return "Approved for calculation";
  if (approvalStatus === "PENDING_REVIEW") return "Pending review";
  if (approvalStatus === "REJECTED") return "Rejected";
  if (approvalStatus === "DRAFT") return "Draft";
  return "Sample, not verified for official use";
}

function RuleCards({ rules, maintain = false }: { rules: { id: string; code: string; name: string; effectiveFrom: string; source: string; reference: string; status: string; approvalStatus: string; active: boolean; note: string; rejectionReason: string }[]; maintain?: boolean }) {
  return <div className="grid">{rules.map((rule) => <div key={rule.id} className="card"><p className="record"><strong><Tx text={rule.name} /></strong><Status value={rule.active ? "ACTIVE" : "INACTIVE"} /></p><p className="hint">{rule.code} · <Tx text="Effective from" /> {rule.effectiveFrom}</p><p className="hint"><Tx text="Source" />: {rule.source ? <Tx text={rule.source} /> : <Tx text="No source recorded" />}{rule.reference ? <> · <Tx text={rule.reference} /></> : null}</p><p className="hint"><Tx text="Technical check" />: <Tx text={rule.status === "VALIDATED" ? "Technical check passed" : "Draft"} /></p><p className="hint"><Tx text="Regulatory verification" />: <Tx text={verificationLabel(rule.approvalStatus)} /></p>{rule.rejectionReason ? <p className="hint"><Tx text={rule.rejectionReason} /></p> : null}<p><Tx text={rule.note} /></p>{maintain && (rule.approvalStatus === "PENDING_REVIEW" || rule.approvalStatus === "DRAFT") ? <form action={decideRuleAction} className="stack-form"><TInput type="hidden" name="id" value={rule.id} /><label className="field"><Tx text="Rejection reason" /><TInput name="reason" /></label><div className="form-actions"><button className="btn" name="decision" value="APPROVED"><Tx text="Approve rule" /></button><button className="btn secondary" name="decision" value="REJECTED"><Tx text="Reject rule" /></button></div></form> : null}</div>)}</div>;
}

async function PayrollModule({ path, companyId, ctx, query, banner, data }: { path: string; companyId: string; ctx: Awaited<ReturnType<typeof requireUser>>; query: Record<string, string | undefined>; banner: React.ReactNode; data: Awaited<ReturnType<typeof lookups>> | null }) {
  if (!hasPerm(ctx, "payroll.view") && !hasPerm(ctx, "payroll.prepare") && !hasPerm(ctx, "payroll.approve") && !hasPerm(ctx, "payroll.publish")) redirect("/forbidden?need=payroll.view");
  const periods = data?.periods || [];
  const selected = periods.find((period) => period.id === query.period) || periods[0];
  if (path === "payroll/components") {
    const [components, levels, people] = await Promise.all([
      prisma.payrollComponent.findMany({ where: { companyId }, orderBy: { name: "asc" } }),
      prisma.positionLevel.findMany({ where: { companyId }, orderBy: { rank: "asc" } }),
      prisma.employee.findMany({ where: { companyId }, select: { position: { select: { levelId: true } } } }),
    ]);
    return <div><PageTitle title="Salary Components" subtitle="A component applies to every employee, or only to the job levels selected here. Payroll and salary simulation use the same list." />{banner}<SalaryComponents locale={ctx.locale} levels={levels.map((row) => ({ id: row.id, name: row.name, active: row.active }))} employees={people.map((row) => ({ levelId: row.position?.levelId || "" }))} components={components.map((row) => ({ id: row.id, name: row.name, kind: row.kind, calc: row.calc, amount: row.amount, active: row.active, scope: row.scope, effectiveFrom: row.effectiveFrom, levelIds: (() => { try { const parsed = JSON.parse(row.levelIds) as unknown; return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : []; } catch { return []; } })() }))} /></div>;
  }
  if (path === "payroll/periods") {
    return <div><PageTitle title="Payroll Period" />{banner}<div className="card">{periods.length === 0 ? <p className="empty"><Tx text={"No payroll periods yet."} /></p> : <div className="table-wrap"><table><thead><tr><th><Tx text={"Name"} /></th><th><Tx text={"Kind"} /></th><th><Tx text={"Status"} /></th><th><Tx text={"Payslips"} /></th></tr></thead><tbody>{periods.map((period) => <tr key={period.id}><td>{period.name}</td><td>{translate(ctx.locale, period.kind === "BONUS" ? "Bonus" : period.kind === "THR" ? "THR" : "Regular")}</td><td><Status value={period.status} /></td><td>{translate(ctx.locale, period.payslipPublished ? "Published" : "Not published")}</td></tr>)}</tbody></table></div>}<form action={periodAction} className="inset"><label className="field"><Tx text={"Name"} /><TInput name="name" placeholder="Period name" required /></label><label className="field"><Tx text={"Kind"} /><select name="kind"><option value="REGULAR"><Tx text="Regular" /></option><option>THR</option><option value="BONUS"><Tx text="Bonus" /></option></select></label><label className="field"><Tx text={"Start"} /><TInput name="startDate" type="date" required /></label><label className="field"><Tx text={"End"} /><TInput name="endDate" type="date" required /></label><label className="field"><Tx text={"Cutoff"} /><TInput name="cutoffDate" type="date" required /></label><label className="field"><Tx text={"Pay date"} /><TInput name="payDate" type="date" required /></label><button className="btn"><Tx text={"Create period"} /></button></form></div></div>;
  }
  if (path === "payroll/thr") {
    return <div><PageTitle title="THR & Bonus" subtitle="THR and bonus use the same prepare, different-user approval, lock, and manual payslip publish cycle." />{banner}<form action={extraAction} className="card stack-form"><label className="field"><Tx text={"Employee"} /><select name="employeeId">{data?.employees.map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}</select></label><label className="field"><Tx text={"Year"} /><TInput name="year" type="number" defaultValue={new Date().getFullYear()} /></label><label className="field"><Tx text={"Kind"} /><select name="kind"><option>THR</option><option value="BONUS"><Tx text="Bonus" /></option></select></label><label className="field"><Tx text={"Mode"} /><select name="mode"><option value="MANUAL"><Tx text="Manual" /></option><option value="ONE_MONTH_BASIC"><Tx text="One month of basic salary" /></option></select></label><label className="field"><Tx text={"Manual amount"} /><TInput name="amount" type="number" placeholder="Used only for manual mode" /></label><button className="btn"><Tx text={"Save"} /></button></form><p className="hint"><Tx text={"Create a THR or Bonus period, then process it. One month of basic salary is used only when that mode is selected."} /></p></div>;
  }
  if (!selected) return <div><PageTitle title="Payroll" />{banner}<div className="card"><Tx text={"Create a payroll period first."} /></div></div>;
  const items = await prisma.payrollItem.findMany({
    where: {
      periodId: selected.id,
      ...(path === "payroll" ? {} : {
        employee: {
          ...(query.branchId ? { branchId: query.branchId } : {}),
          ...(query.departmentId ? { departmentId: query.departmentId } : {}),
        },
      }),
    },
    include: { employee: true },
  });
  const filterNames = [data?.branches.find((row) => row.id === query.branchId)?.name, data?.departments.find((row) => row.id === query.departmentId)?.name].filter(Boolean);
  const editable = path === "payroll/processing" && canEditPayroll(selected.status, selected.preparedById, ctx.userId) && hasPerm(ctx, "payroll.prepare");
  const adjustments = await prisma.payrollAdjustment.findMany({ where: { periodId: selected.id }, orderBy: { createdAt: "asc" } });
  const actorIds = [...new Set(adjustments.map((row) => row.actorId).filter(Boolean))];
  const actors = actorIds.length ? await prisma.user.findMany({ where: { id: { in: actorIds } }, include: { employee: { select: { fullName: true } } } }) : [];
  const actorName = new Map(actors.map((user) => [user.id, user.employee?.fullName || user.email]));
  const revisions = await prisma.approvalDecision.findMany({ where: { decision: "RETURNED", task: { companyId, module: "PAYROLL", subjectId: selected.id } }, orderBy: { createdAt: "desc" } });
  if (path === "payroll/adjustments") {
    return <div><PageTitle title="Payroll Adjustment" subtitle="Adjustments before lock are included on the next calculation. After lock, open a separate adjustment period. The locked result stays unchanged." />{banner}<div className="card"><Pipeline status={selected.status} /><p className="record"><strong>{selected.name}</strong><Status value={selected.status} /></p>{selected.status === "LOCKED" ? <form action={adjustmentPeriodAction}><TInput type="hidden" name="id" value={selected.id} /><button className="btn"><Tx text={"Open controlled adjustment period"} /></button></form> : <form action={adjustmentAction} className="inset"><TInput type="hidden" name="periodId" value={selected.id} /><label className="field"><Tx text={"Employee"} /><select name="employeeId">{data?.employees.map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}</select></label><label className="field"><Tx text={"Name"} /><TInput name="name" placeholder="Adjustment name" required /></label><label className="field"><Tx text={"Kind"} /><select name="kind"><option value="EARNING"><Tx text="Earning" /></option><option value="DEDUCTION"><Tx text="Deduction" /></option><option value="INCENTIVE"><Tx text="Incentive" /></option></select></label><label className="field"><Tx text={"Amount"} /><TInput name="amount" type="number" required /></label><label className="field"><Tx text={"Reason"} /><TInput name="reason" placeholder="Reason" required /></label><button className="btn"><Tx text={"Add adjustment"} /></button></form>}</div></div>;
  }
  if (path === "payroll/payslips") {
    const locked = periods.filter((period) => period.status === "LOCKED");
    return <div><PageTitle title="Payslip Management" subtitle="Finalizing a payroll does not publish payslips. Publish is a separate manual action. A locked period can also download the bank transfer file." />{banner}{locked.length === 0 ? <div className="card empty"><Tx text={"No locked period is waiting to be published."} /></div> : <div className="grid stats">{locked.map((period) => <div key={period.id} className="card"><form action={publishAction}><TInput type="hidden" name="id" value={period.id} /><p className="section-label">{period.kind}</p><strong>{period.name}</strong><p className="hint"><Tx text={period.payslipPublished ? "Published" : "Locked, not published"} /></p>{period.payslipPublished ? null : <button className="btn"><Tx text={"Publish payslips"} /></button>}</form><a className="text-action" href={`/api/payroll/transfer?period=${period.id}`}>CSV</a> <a className="text-action" href={`/api/payroll/transfer?period=${period.id}&format=bca`}>BCA</a> <a className="text-action" href={`/api/payroll/transfer?period=${period.id}&format=mandiri`}>Mandiri</a> <a className="text-action" href={`/api/payroll/full?period=${period.id}`}><Tx text={"Full payroll report"} /></a> <a className="text-action" href={`/api/payroll/full?period=${period.id}&format=csv`}><Tx text={"Full payroll CSV"} /></a></div>)}</div>}{hasPerm(ctx, "payroll.publish") ? <form action={resendPayslipAction} className="card stack-form" style={{ marginTop: 14 }}><p className="section-label"><Tx text={"Resend payslips"} /></p><p className="hint"><Tx text={"Pick a month. DORA emails the PDF for every published payslip in that month. The PIN is not in the email."} /></p><label className="field"><Tx text={"Month"} /><TInput name="month" type="month" defaultValue={currentMonth()} required /></label><button className="btn" type="submit"><Tx text={"Resend payslip PDFs"} /></button></form> : null}</div>;
  }
  const ruleLine = await statutoryRuleLine(selected, items.length > 0);
  if (path === "payroll") {
    const note = items.length === 0
      ? "Payroll data is not available for this period."
      : selected.status === "PROCESSED"
        ? "This payroll is being processed and has not been submitted for approval."
        : selected.status === "NEEDS_REVISION"
          ? "This payroll was returned for revision."
          : selected.status === "SUBMITTED"
            ? "This payroll is waiting for approval."
            : selected.status === "APPROVED"
              ? "This payroll is approved and is not locked yet."
              : selected.status === "LOCKED"
                ? "This payroll is finished and locked."
                : "This payroll is still a draft.";
    return <div><PageTitle title="Payroll Overview" subtitle="A summary of the selected payroll. Pay is changed in Payroll Processing." />{banner}<PayrollDashboard periods={periods.map((period) => ({ id: period.id, name: period.name }))} selectedId={selected.id} employees={items.length} gross={items.reduce((sum, item) => sum + item.gross, 0)} deduction={items.reduce((sum, item) => sum + item.deduction, 0)} net={items.reduce((sum, item) => sum + item.net, 0)} pph={items.reduce((sum, item) => sum + item.pph21, 0)} pphCompany={items.reduce((sum, item) => sum + storedTaxShare(item).company, 0)} pphEmployee={items.reduce((sum, item) => sum + storedTaxShare(item).employee, 0)} companyCost={items.reduce((sum, item) => sum + item.gross + item.bpjsEmployer + storedTaxShare(item).company, 0)} status={selected.status} note={note} /></div>;
  }
  return <div><PageTitle title={path === "payroll/approval" ? "Payroll Approval" : "Payroll Processing"} subtitle="The approver must be a different user from the preparer, even when both have the Payroll role." />{banner}<form className="toolbar"><label className="field"><Tx text={"Period"} /><select name="period" defaultValue={selected.id}>{periods.map((period) => <option key={period.id} value={period.id}>{period.name}</option>)}</select></label><div className="toolbar-actions"><button className="btn"><Tx text={"Show period"} /></button></div></form><div className="card"><Pipeline status={selected.status} /><p className="record"><strong>{selected.name}</strong><span>{translate(ctx.locale, selected.kind === "BONUS" ? "Bonus" : selected.kind === "THR" ? "THR" : "Regular")}</span></p><Status value={selected.status} />{filterNames.length ? <p className="hint">{translate(ctx.locale, "Filtered:")} {filterNames.join(" · ")}</p> : null}{selected.warningNote ? <p className="hint">{selected.warningNote.split("\n").map((line) => translate(ctx.locale, line)).join(" ")}</p> : null}<StatutoryNote line={ruleLine} />{selected.decisionNote ? <p className="hint">{translate(ctx.locale, "Approver note")}: {selected.decisionNote}</p> : null}{selected.needsRecalc ? <p className="hint"><Tx text={"Recalculate after the manual change before submitting."} /></p> : null}{revisions.some((row) => row.note && row.note !== selected.decisionNote) ? <div className="hint">{revisions.filter((row) => row.note && row.note !== selected.decisionNote).map((row) => <p key={row.id}>{translate(ctx.locale, "Approver note")}: {row.note}</p>)}</div> : null}<div className="form-actions">{hasPerm(ctx, "payroll.prepare") && ["DRAFT", "PROCESSED", "NEEDS_REVISION"].includes(selected.status) && (!selected.preparedById || selected.preparedById === ctx.userId) ? <form action={processAction}><TInput type="hidden" name="id" value={selected.id} /><button className="btn"><Tx text={selected.status === "DRAFT" ? "Process payroll" : "Recalculate"} /></button></form> : null}{hasPerm(ctx, "payroll.prepare") && canSubmitPayroll(selected.status, selected.needsRecalc) && selected.preparedById === ctx.userId ? <form action={submitPayrollAction}><TInput type="hidden" name="id" value={selected.id} /><button className="btn"><Tx text={selected.status === "NEEDS_REVISION" ? "Submit again for approval" : "Submit for approval"} /></button></form> : null}</div>{hasPerm(ctx, "payroll.approve") && selected.status === "SUBMITTED" ? <form action={payrollDecisionAction} className="inset"><TInput type="hidden" name="id" value={selected.id} /><label className="field"><Tx text={"Note"} /><TInput name="note" placeholder="Note" /></label><ChoiceButtons className="form-actions" choices={[{ value: "APPROVED", label: translate(ctx.locale, "Approve") }, { value: "RETURNED", label: translate(ctx.locale, "Return for revision"), secondary: true }]} /></form> : null}{hasPerm(ctx, "payroll.finalize") && selected.status === "APPROVED" ? <form action={finalizeAction} className="inset"><TInput type="hidden" name="id" value={selected.id} /><label><TInput name="confirm" type="checkbox" /> <Tx text={"I understand this locks the result"} /></label><button className="btn"><Tx text={"Finalize and lock"} /></button></form> : null}<PayLines periodId={selected.id} canEdit={editable} items={items.map((item) => ({ id: item.id, employeeId: item.employeeId, employeeName: item.employee.fullName, gross: item.gross, deduction: item.deduction, net: item.net, pph21: item.pph21, lines: JSON.parse(item.breakdown) as { name: string; kind: string; amount: number }[] }))} adjustments={adjustments.map((row) => ({ id: row.id, employeeId: row.employeeId, name: row.name, kind: row.kind, amount: row.amount, reason: row.reason, beforeGross: row.beforeGross, beforeDeduction: row.beforeDeduction, beforeNet: row.beforeNet, beforePph21: row.beforePph21, beforeAmount: row.beforeAmount, actorName: actorName.get(row.actorId) || "", when: `${formatLongDate(todayJakarta(row.createdAt), ctx.locale)} ${timeJakarta(row.createdAt)}`, createdAt: row.createdAt.toISOString() }))} /><div className="page-actions"><Link className="btn secondary" href={`/payroll/processing?period=${selected.id}`}><Tx text={"Processing"} /></Link><Link className="btn secondary" href={`/payroll/approval?period=${selected.id}`}><Tx text={"Approval"} /></Link></div></div></div>;
}

async function TaxModule({ path, companyId, ctx, banner, query }: { path: string; companyId: string; ctx: Awaited<ReturnType<typeof requireUser>>; banner: React.ReactNode; query: Record<string, string | undefined> }) {
  if (path === "platform/rules") {
    if (!hasPerm(ctx, "tax.platform")) return notFound();
    const rules = await prisma.statutoryRule.findMany({ orderBy: { effectiveFrom: "desc" } });
    const platform = await prisma.platformSetting.findUnique({ where: { id: 1 } });
    return <div><PageTitle title="Platform Statutory Rules" subtitle="Companies cannot edit these formulas. The seeded rule is a sample and must be replaced before it is treated as an official filing rule." />{banner}<p className="hint"><Tx text="Automatic update is off." /> <Tx text="No official programmable source is connected. No rule was created." /></p><p className="hint"><Tx text="Last check" />: {platform?.regulatoryCheckedAt ? platform.regulatoryCheckedAt.toISOString().slice(0, 16).replace("T", " ") : <Tx text="Not checked yet" />}</p><form action={checkRegulatoryAction}><TInput type="hidden" name="return" value="platform" /><button className="btn secondary"><Tx text="Check for updates" /></button></form><RuleCards rules={rules} maintain /><form action={platformRuleAction} className="card stack-form"><p className="hint"><Tx text="Saving a version does not activate it. Submit it for review, then approve it. The sample rule remains until an approved rule covers the period." /></p><label className="field"><Tx text={"Code"} /><TInput name="code" placeholder="Code" required /></label><label className="field"><Tx text={"Name"} /><TInput name="name" placeholder="Name" required /></label><label className="field"><Tx text={"Effective from"} /><TInput name="effectiveFrom" type="date" required /></label><label className="field"><Tx text={"Source"} /><TInput name="source" placeholder="Source" required /></label><label className="field"><Tx text={"Reference"} /><TInput name="reference" placeholder="Reference" /></label><label className="field"><Tx text={"Rule JSON"} /><TTextarea name="definition" placeholder="Rule JSON" required /></label><label className="field"><Tx text={"Note"} /><TTextarea name="note" /></label><label><TInput name="review" type="checkbox" /> <Tx text={"Submit for review"} /></label><button className="btn"><Tx text={"Save rule version"} /></button></form></div>;
  }
  if (!hasPerm(ctx, "tax.view") && !hasPerm(ctx, "tax.configure")) return notFound();
  const setting = await prisma.companyStatutorySetting.findUnique({ where: { companyId } });
  const rules = await prisma.statutoryRule.findMany({ orderBy: { effectiveFrom: "desc" } });
  const currentRule = ruleForDate(rules, todayJakarta());
  const items = await prisma.payrollItem.findMany({ where: { period: { companyId } }, include: { employee: true, period: true }, orderBy: [{ period: { startDate: "desc" } }, { employee: { fullName: "asc" } }] });
  if (path === "tax/config") redirect("/tax/bpjs?view=changes");
  if (path === "tax/bpjs-health" || path === "tax/bpjs-tk") redirect("/tax/bpjs");
  let definition: import("@/lib/domain").RuleDefinition | null = null;
  if (currentRule) {
    try { definition = JSON.parse(currentRule.definition); } catch { definition = null; }
  }
  const changes = recordedRuleChanges(rules);
  const approved = currentRule?.approvalStatus === "APPROVED";
  if (path === "tax/bpjs") {
    const people = await prisma.employee.findMany({ where: { companyId }, orderBy: { fullName: "asc" } });
    const members = membershipRows(people);
    const platform = await prisma.platformSetting.findUnique({ where: { id: 1 } });
    const audits = await prisma.auditLog.findMany({ where: { companyId, action: "tax.parameters" }, orderBy: { createdAt: "desc" }, take: 100 });
    const actorIds = [...new Set(audits.map((row) => row.actorId))];
    const actors = actorIds.length ? await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, email: true } }) : [];
    const actorEmail = new Map(actors.map((user) => [user.id, user.email]));
    const left = rules.find((rule) => rule.id === query.compareFrom);
    const right = rules.find((rule) => rule.id === query.compareTo);
    let diff: { field: string; before: string; after: string }[] | null = null;
    if (left && right) {
      try { diff = ruleDiff(JSON.parse(left.definition), JSON.parse(right.definition)); } catch { diff = null; }
    }
    const regulation = changes.filter((row) => row.program && row.program !== "PPh 21").map((row) => ({ ...row, programName: bpjsProgram(row.program)?.name || row.program, reason: "—", kind: "Regulation" }));
    const companyRows = companyParameterChanges(audits.map((row) => ({ id: row.id, detail: row.detail, createdAt: row.createdAt, actor: actorEmail.get(row.actorId) || "" }))).map((row) => ({
      ...row, code: "—", programName: row.program === "BPJS" ? "Company wage base" : bpjsProgram(row.program)?.name || row.program, source: "—", kind: "Company parameter", status: "COMPANY",
    }));
    return <div><PageTitle title="BPJS Components" subtitle="Manage BPJS programs, calculation parameters, employee membership, and recorded rule changes." />{banner}<BpjsWorkspace view={query.view || ""} family={query.family || ""} program={query.program || ""} section={query.section || ""} approved={approved} ruleCode={currentRule?.code || ""} effectiveFrom={currentRule?.effectiveFrom || ""} source={currentRule?.source || ""} definition={definition} company={{ jkkClass: setting?.jkkClass ?? 1, bpjsKesEnabled: setting?.bpjsKesEnabled ?? true, includeOvertime: setting?.includeOvertime ?? false }} canEditRule={hasPerm(ctx, "tax.platform")} canEditCompany={hasPerm(ctx, "tax.configure")} members={members} changes={[...companyRows, ...regulation]} history={rules.map((rule) => ({ id: rule.id, code: rule.code, effectiveFrom: rule.effectiveFrom, approvalStatus: rule.approvalStatus, source: rule.source, user: rule.reviewedBy, when: rule.createdAt.toISOString().slice(0, 16).replace("T", " ") }))} regulatory={{ checkedAt: platform?.regulatoryCheckedAt ? platform.regulatoryCheckedAt.toISOString().slice(0, 16).replace("T", " ") : "", result: platform?.regulatoryCheckResult || "", pending: rules.filter((rule) => rule.approvalStatus === "PENDING_REVIEW").length, canCheck: hasPerm(ctx, "tax.configure") }} compare={{ from: query.compareFrom || "", to: query.compareTo || "", rules: rules.map((rule) => ({ id: rule.id, code: rule.code })), diff }} /></div>;
  }
  if (path === "tax/pph21") {
    const rows = await loadPph21Rows(companyId, { period: query.period, employee: query.employee, status: query.status });
    const share = await taxShareState(companyId, todayJakarta());
    const audits = await prisma.auditLog.findMany({ where: { companyId, action: "tax.share" }, orderBy: { createdAt: "desc" }, take: 100 });
    const actors = audits.length ? await prisma.user.findMany({ where: { id: { in: [...new Set(audits.map((row) => row.actorId))] } }, select: { id: true, email: true } }) : [];
    const actorEmail = new Map(actors.map((user) => [user.id, user.email]));
    const shareChanges = audits.flatMap((row) => {
      try {
        const detail = JSON.parse(row.detail) as { kind: string; name: string; before: number | null; after: number | null; effectiveFrom: string; note: string };
        const label = (value: number | null) => value == null ? "Company default" : `${value}% / ${100 - value}%`;
        return [{
          id: row.id,
          field: detail.kind === "employee" ? `Employee tax share · ${detail.name}` : "Company tax share",
          before: label(detail.before),
          after: label(detail.after),
          source: detail.note || (detail.kind === "employee" ? detail.name : "Company default"),
          effectiveFrom: detail.effectiveFrom || "",
          status: "COMPANY",
          user: actorEmail.get(row.actorId) || "",
          when: row.createdAt.toISOString().slice(0, 16).replace("T", " "),
        }];
      } catch {
        return [];
      }
    });
    return <div><PageTitle title="PPh 21" subtitle="Review PPh 21 parameters, the TER and Pasal 17 methods, and the withholding stored on payroll." />{banner}<Pph21Workspace tab={query.tab || ""} approved={approved} ruleCode={currentRule?.code || ""} effectiveFrom={currentRule?.effectiveFrom || ""} source={currentRule?.source || ""} definition={definition} rows={rows} filters={{ period: query.period || "", employee: query.employee || "", status: query.status || "" }} selectedId={query.item || ""} changes={[...shareChanges, ...changes.filter((row) => row.program === "PPh 21").map((row) => ({ id: row.id, field: row.field, before: row.before, after: row.after, source: row.source, effectiveFrom: row.effectiveFrom, status: row.status, user: row.user, when: row.when }))]} share={{ canEdit: hasPerm(ctx, "tax.configure"), companyPercent: share.companyPercent, effectiveFrom: share.effectiveFrom, employees: share.employees }} /></div>;
  }

  const title = path === "tax/reports" ? "Tax & Statutory Reports" : "Tax & Statutory Overview";
  return <div><PageTitle title={title} subtitle="Exports are files for administrative use. Nothing is sent to a government system." />{banner}<p className="hint">{currentRule ? <><Tx text="Statutory rule" />: {currentRule.code} · {currentRule.name} · <Tx text="Effective from" /> {currentRule.effectiveFrom} · {currentRule.source || <Tx text="No source recorded" />} · <Tx text={verificationLabel(currentRule.approvalStatus)} /></> : <Tx text="No validated statutory rule is effective for this period." />}</p><div className="page-actions"><Link className="btn secondary" href="/tax/pph21"><Tx text="PPh 21" /></Link><Link className="btn secondary" href="/tax/bpjs"><Tx text="BPJS Components" /></Link><form method="get" action="/api/reports/tax"><TInput type="hidden" name="month" value={query.period || ""} /><TInput type="hidden" name="employee" value={query.employee || ""} /><button className="btn secondary"><Tx text={"Export Excel"} /></button></form><form method="get" action="/api/reports/tax"><TInput type="hidden" name="format" value="pdf" /><TInput type="hidden" name="month" value={query.period || ""} /><TInput type="hidden" name="employee" value={query.employee || ""} /><button className="btn secondary"><Tx text={"Export PDF"} /></button></form></div><div className="card table-wrap">{items.length === 0 ? <p className="empty"><Tx text={"No statutory lines yet."} /></p> : <><form className="toolbar" method="get"><label className="field"><Tx text={"Period"} /><TInput name="period" placeholder="YYYY-MM" defaultValue={query.period || ""} /></label><label className="field"><Tx text={"Employee"} /><TInput name="employee" placeholder="Name or employee ID" defaultValue={query.employee || ""} /></label><div className="toolbar-actions"><button className="btn"><Tx text={"Filter"} /></button><Link className="btn secondary" href={path === "tax/reports" ? "/tax/reports" : "/tax"}><Tx text={"Clear filter"} /></Link></div></form><table><thead><tr><th><Tx text={"Period"} /></th><th><Tx text={"Employee"} /></th><th className="num"><Tx text={"PPh 21"} /></th><th className="num"><Tx text={"Company (%)"} /></th><th className="num"><Tx text={"Company share"} /></th><th className="num"><Tx text={"Employee (%)"} /></th><th className="num"><Tx text={"Employee share"} /></th><th className="num"><Tx text={"BPJS employee"} /></th><th className="num"><Tx text={"BPJS employer"} /></th></tr></thead><tbody>{items.filter((item) => { const period = item.period.startDate.slice(0, 7); const needle = (query.employee || "").trim().toLowerCase(); return (!query.period || period === query.period) && (!needle || item.employee.fullName.toLowerCase().includes(needle) || item.employee.employeeCode.toLowerCase().includes(needle)); }).map((item) => { const share = storedTaxShare(item); return <tr key={item.id}><td>{item.period.startDate.slice(0, 7)}</td><td>{item.employee.fullName}</td><td className="num">{formatIdr(item.pph21)}</td><td className="num">{share.percent}%</td><td className="num">{formatIdr(share.company)}</td><td className="num">{100 - share.percent}%</td><td className="num">{formatIdr(share.employee)}</td><td className="num">{formatIdr(item.bpjsEmployee)}</td><td className="num">{formatIdr(item.bpjsEmployer)}</td></tr>; })}</tbody></table></>}</div></div>;
}

function membershipRows(people: { id: string; employeeCode: string; fullName: string; status: string; lastWorkingDay: string; bpjsHealthNo: string; bpjsHealthOn: boolean; bpjsHealthStart: string; bpjsTkNo: string; bpjsJht: boolean; bpjsJkk: boolean; bpjsJkm: boolean; bpjsJp: boolean; bpjsTkStart: string }[]): MemberRow[] {
  const rows: MemberRow[] = [];
  for (const person of people) {
    const end = person.status === "INACTIVE" ? person.lastWorkingDay : "";
    const health = person.bpjsHealthOn ? (person.bpjsHealthNo ? "Recorded" : "Incomplete") : "Not enrolled";
    rows.push({ id: `${person.id}:JKN`, code: person.employeeCode, name: person.fullName, program: "JKN", number: person.bpjsHealthNo, status: person.bpjsHealthOn ? "Enrolled" : "Not enrolled", start: person.bpjsHealthStart, end, verification: health });
    for (const [program, flag] of [["JHT", person.bpjsJht], ["JKK", person.bpjsJkk], ["JKM", person.bpjsJkm], ["JP", person.bpjsJp]] as const) {
      rows.push({ id: `${person.id}:${program}`, code: person.employeeCode, name: person.fullName, program, number: person.bpjsTkNo, status: flag ? "Enrolled" : "Not enrolled", start: person.bpjsTkStart, end, verification: flag ? (person.bpjsTkNo ? "Recorded" : "Incomplete") : "Not enrolled" });
    }
    rows.push({ id: `${person.id}:JKP`, code: person.employeeCode, name: person.fullName, program: "JKP", number: "", status: "Not recorded", start: "", end, verification: "Not recorded" });
  }
  return rows;
}

async function ApprovalModule({ path, companyId, ctx, banner, data, query }: { path: string; companyId: string; ctx: Awaited<ReturnType<typeof requireUser>>; banner: React.ReactNode; data: Awaited<ReturnType<typeof lookups>> | null; query: Record<string, string | undefined> }) {
  if (path === "approvals/workflow") {
    return <div><PageTitle title="Workflow Configuration" subtitle="Core approval stages are fixed. This page does not add stages." />{banner}<div className="card"><p className="rule"><Tx text={"Leave, overtime, offsite attendance, and employee loans go to the direct supervisor. Return for revision sends leave or overtime back to the employee."} /></p><p className="rule"><Tx text={"Attendance correction is an HR action, not an employee approval flow. An approved offsite day is recorded as present without a GPS clock-in."} /></p><p className="rule"><Tx text={"Overtime compensation review is an HR check after approval. It is not a second approval."} /></p><p className="rule"><Tx text={"Payroll approval must be a different person from the preparer. Delegation cannot bypass that rule."} /></p><p className="rule"><Tx text={"A company appoints the supervisor on the employee record and grants Approve Payroll through the role. It cannot insert an extra approval stage."} /></p></div></div>;
  }
  if (path === "approvals/delegation") {
    const rows = await prisma.delegation.findMany({ where: { companyId, OR: [{ fromUserId: ctx.userId }, { toUserId: ctx.userId }] } });
    const users = companyId ? await prisma.user.findMany({ where: { companyId, status: "ACTIVE", NOT: { id: ctx.userId } } }) : [];
    return <div><PageTitle title="Approval Delegation" subtitle="A delegation has a start, an end, and a module scope." />{banner}<div className="card">{rows.length === 0 ? <p className="empty"><Tx text={"No delegations yet."} /></p> : <div className="record-list">{rows.map((row) => <p className="record" key={row.id}><strong>{row.startDate} – {row.endDate}</strong><span>{row.modules}</span></p>)}</div>}</div><form action={delegationAction} className="card stack-form"><label className="field"><Tx text={"Delegate to"} /><select name="toUserId">{users.map((user) => <option key={user.id} value={user.id}>{user.email}</option>)}</select></label><p className="section-label"><Tx text={"Modules"} /></p><label><TInput name="modules" type="checkbox" value="LEAVE" /> <Tx text={"Leave"} /></label><label><TInput name="modules" type="checkbox" value="OVERTIME" /> <Tx text={"Overtime"} /></label><label><TInput name="modules" type="checkbox" value="PROFILE" /> <Tx text={"Profile"} /></label><label><TInput name="modules" type="checkbox" value="PAYROLL" /> <Tx text={"Payroll"} /></label><label><TInput name="modules" type="checkbox" value="ATTENDANCE" /> <Tx text={"Offsite attendance"} /></label><label><TInput name="modules" type="checkbox" value="LOAN" /> <Tx text={"Loans"} /></label><label><TInput name="modules" type="checkbox" value="REIMBURSEMENT" /> <Tx text={"Reimbursement"} /></label><label><TInput name="modules" type="checkbox" value="SHIFT" /> <Tx text={"Shift swap"} /></label><label><TInput name="modules" type="checkbox" value="TIMESHEET" /> <Tx text={"Timesheet"} /></label><label className="field"><Tx text={"Start"} /><TInput name="startDate" type="date" required /></label><label className="field"><Tx text={"End"} /><TInput name="endDate" type="date" required /></label><button className="btn"><Tx text={"Save delegation"} /></button></form></div>;
  }
  if (path === "approvals/history") return <ApprovalHistory ctx={ctx} companyId={companyId} query={query} banner={banner} />;
  const tasks = await prisma.approvalTask.findMany({ where: { companyId, ...(path === "approvals/pending" ? { assigneeId: ctx.userId, status: "PENDING" } : { status: "PENDING" }) }, orderBy: { createdAt: "desc" } });
  const visible = path === "approvals/pending" ? tasks : tasks.filter((task) => task.assigneeId === ctx.userId);
  const attendanceIds = visible.filter((task) => task.module === "ATTENDANCE").map((task) => task.subjectId);
  const attendanceRequests = attendanceIds.length ? await prisma.attendanceRequest.findMany({ where: { id: { in: attendanceIds } }, select: { id: true, kind: true, workDate: true, endDate: true, place: true, note: true, clockInAt: true, clockOutAt: true, createdAt: true, employee: { select: { fullName: true } } } }) : [];
  const attendanceTimes = new Map(attendanceRequests.map((row) => [row.id, row]));
  const kpiIds = visible.filter((task) => task.module === "KPI" || task.module === "KPI_EVAL").map((task) => task.subjectId);
  const kpiGoals = kpiIds.length ? await prisma.goal.findMany({ where: { id: { in: kpiIds } }, include: { employee: { include: { department: true } } } }) : [];
  const makerIds = [...new Set(kpiGoals.map((goal) => goal.assignedById).filter(Boolean))];
  const makers = makerIds.length ? await prisma.employee.findMany({ where: { id: { in: makerIds } }, select: { id: true, fullName: true } }) : [];
  const kpiById = new Map(kpiGoals.map((goal) => [goal.id, goal]));
  const makerName = new Map(makers.map((maker) => [maker.id, maker.fullName]));
  return <div><PageTitle title={path === "approvals/pending" ? "Pending Approvals" : "Approval Overview"} subtitle="You see tasks assigned to you." />{banner}<div className="grid">{visible.length === 0 ? <div className="card"><Tx text={"No pending tasks."} /></div> : visible.map((task) => {
    const attendance = attendanceLine(attendanceTimes.get(task.subjectId), ctx.locale);
    const goal = kpiById.get(task.subjectId);
    const detail = goal ? kpiLine(goal, makerName.get(goal.assignedById) || "", ctx.locale, task.module === "KPI_EVAL") : attendance.text;
    return <DecisionCard key={task.id} task={task} locale={ctx.locale} detail={detail} more={goal ? <KpiPanel goal={goal} maker={makerName.get(goal.assignedById) || ""} approver={ctx.fullName} evaluation={task.module === "KPI_EVAL"} locale={ctx.locale} /> : null} allowReturn={attendance.travel || task.module === "KPI" || task.module === "KPI_EVAL"} />;
  })}</div>{data ? null : null}</div>;
}

function KpiPanel({ goal, maker, approver, evaluation, locale }: { goal: { title: string; metric: string; target: number; unit: string; weight: number; direction: string; startDate: string; endDate: string; current: number; score: number; feedback: string; progressNote: string; employee: { fullName: string; department: { name: string } | null } }; maker: string; approver: string; evaluation: boolean; locale: string }) {
  const t = (value: string) => translate(locale, value);
  const direction = goal.direction === "LOWER" ? "Lower" : goal.direction === "MILESTONE" ? "Milestone" : "Higher";
  const achievement = Math.round(kpiAchievement(goal.direction, goal.target, goal.current) * 100) / 100;
  const weighted = Math.round((goal.score * goal.weight) / 100 * 100) / 100;
  const pair = (label: string, value: string) => <p><span className="hint">{t(label)}</span><br /><strong>{value || "—"}</strong></p>;
  return (
    <KpiToggle view={t("View detail")} hide={t("Hide detail")}>
      <div className="card" style={{ margin: "8px 0" }}>
        <div className="meter-top"><strong>{t("KPI details")}</strong><span className="badge neutral">{evaluation ? t("KPI evaluation approval") : t("KPI target approval")}</span></div>
        <div className="form-grid">
          {pair("Employee", goal.employee.fullName)}
          {pair("Department", goal.employee.department?.name || "")}
          {pair("Submitted by", maker)}
          {pair("Approver", approver)}
          {pair("Title", goal.title)}
          {pair("Measure", goal.metric)}
          {pair("Target", String(goal.target))}
          {pair("Unit", goal.unit)}
          {pair("Weight", `${goal.weight}%`)}
          {pair("Direction", t(direction))}
          {pair("Start", formatLongDate(goal.startDate, locale))}
          {pair("End", formatLongDate(goal.endDate, locale))}
          {evaluation ? pair("Actual", `${goal.current} ${goal.unit}`.trim()) : null}
          {evaluation ? pair("Achievement", `${Number.isInteger(achievement) ? achievement.toFixed(0) : achievement.toFixed(2)}%`) : null}
          {evaluation ? pair("Score", String(goal.score)) : null}
          {evaluation ? pair("Weighted score", String(weighted)) : null}
          {evaluation ? pair("Employee note", goal.progressNote) : null}
          {evaluation ? pair("Feedback", goal.feedback) : null}
          {evaluation ? pair("Evaluated by", maker) : null}
        </div>
      </div>
    </KpiToggle>
  );
}

function kpiLine(goal: { title: string; target: number; unit: string; weight: number; startDate: string; endDate: string; current: number; direction: string; score: number; feedback: string; employee: { fullName: string } }, maker: string, locale: string, evaluation: boolean) {
  const t = (value: string) => translate(locale, value);
  const base = `${t("Submitted by")} ${maker || "—"} · ${t("Employee")} ${goal.employee.fullName} · ${goal.title} · ${t("Target")} ${goal.target} ${goal.unit} · ${t("Weight")} ${goal.weight}% · ${goal.startDate} – ${goal.endDate}`;
  if (!evaluation) return base;
  return `${base} · ${t("Actual")} ${goal.current} · ${t("Achievement")} ${kpiAchievement(goal.direction, goal.target, goal.current).toFixed(1)}% · ${t("Score")} ${goal.score}${goal.feedback ? ` · ${goal.feedback}` : ""}`;
}

function attendanceLine(row: { kind: string; workDate: string; endDate: string; place: string; note: string; clockInAt: string; clockOutAt: string; createdAt: Date; employee: { fullName: string } } | undefined, locale: string) {
  if (!row) return { text: "", travel: false };
  const t = (value: string) => translate(locale, value);
  if (row.kind === "TRAVEL") {
    const submitted = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(row.createdAt);
    return { text: `${row.employee.fullName} · ${t("Business travel")} ${row.workDate} – ${row.endDate || row.workDate} · ${row.place}${row.note ? ` · ${row.note}` : ""} · ${t("Submitted on")} ${submitted}`, travel: true };
  }
  return { text: `${t("Requested clock-in")} ${row.clockInAt || "—"} · ${t("Requested clock-out")} ${row.clockOutAt || "—"}`, travel: false };
}

function DecisionCard({ task, locale, detail = "", more = null, allowReturn = false }: { task: { id: string; module: string; subjectId: string; title: string }; locale: string; detail?: string; more?: React.ReactNode; allowReturn?: boolean }) {
  const t = (value: string) => translate(locale, value);
  const head = <div className="decision-head"><Status value={task.module} /><strong>{t(task.title)}</strong></div>;
  const note = <TInput name="note" placeholder={t("Note")} />;
  const standard = (returned = false) => <ChoiceButtons choices={[{ value: "APPROVED", label: t("Approve") }, { value: "REJECTED", label: t("Reject"), secondary: true }, ...(returned ? [{ value: "RETURNED", label: t("Return for revision"), secondary: true }] : [])]} />;
  if (task.module === "LEAVE") return <form action={leaveDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard(true)}</form>;
  if (task.module === "OVERTIME") return <form action={overtimeDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard(true)}</form>;
  if (task.module === "PROFILE") return <form action={profileDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard()}</form>;
  if (task.module === "LEAVE_CANCEL") return <form action={leaveCancelDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} /><TInput name="restoreDays" type="number" step="0.5" placeholder={t("Days to restore")} required />{note}<ChoiceButtons choices={[{ value: "APPROVED", label: t("Approve cancellation") }, { value: "REJECTED", label: t("Keep the leave"), secondary: true }]} /></form>;
  if (task.module === "ATTENDANCE") return <form action={offsiteDecisionAction} className="card decision">{head}{detail ? <p className="hint">{detail}</p> : null}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard(allowReturn)}</form>;
  if (task.module === "LOAN") return <form action={loanDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard()}</form>;
  if (task.module === "KPI") return <form action={kpiDecisionAction} className="card decision">{head}{more}{detail ? <p className="hint">{detail}</p> : null}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard(true)}</form>;
  if (task.module === "KPI_EVAL") return <form action={kpiEvalDecisionAction} className="card decision">{head}{more}{detail ? <p className="hint">{detail}</p> : null}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard(true)}</form>;
  if (task.module === "REIMBURSEMENT") return <form action={claimDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard()}</form>;
  if (task.module === "SHIFT") return <form action={swapDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard()}</form>;
  if (task.module === "TIMESHEET") return <form action={timesheetDecisionAction} className="card decision">{head}<TInput type="hidden" name="id" value={task.subjectId} />{note}{standard()}</form>;
  return <div className="card decision">{head}<p>{t("Open Payroll Approval to decide this payroll. Self-approval stays blocked there.")}</p><Link className="text-action" href="/payroll/approval">{t("Payroll approval")}</Link></div>;
}

async function ReportModule({ path, ctx, query, banner, data }: { path: string; ctx: Awaited<ReturnType<typeof requireUser>>; query: Record<string, string | undefined>; banner: React.ReactNode; data: Awaited<ReturnType<typeof lookups>> | null }) {
  const category = path === "reports" ? "" : path.replace("reports/", "");
  const month = query.month || currentMonth();
  const bounds = monthBounds(month);
  if (!category) {
    const links = [["employee", "Employee"], ["attendance", "Attendance"], ["leave", "Leave & permission"], ["overtime", "Overtime"], ["payroll", "Payroll"], ["tax", "Tax & statutory"], ["approval", "Approvals"]];
    return <div><PageTitle title="Reports" subtitle="Reports are generated when you ask. There is no scheduled report." />{banner}<div className="grid report-grid">{links.map(([link, label]) => <Link key={link} className="card report-link" href={`/reports/${link}`}>{translate(ctx.locale, label)}</Link>)}</div></div>;
  }
  const { buildReport } = await import("@/server/reports");
  let table;
  try {
    table = await buildReport(ctx, category, { from: query.from || bounds.start, to: query.to || bounds.end, branchId: query.branchId || "", departmentId: query.departmentId || "", locationId: query.locationId || "" });
  } catch (error) {
    return <div><PageTitle title="Report" />{banner}<div className="card">{error instanceof Error ? error.message : "Report failed."}</div></div>;
  }
  const exportFields = (
    <>
      <TInput type="hidden" name="from" value={query.from || bounds.start} />
      <TInput type="hidden" name="to" value={query.to || bounds.end} />
      <TInput type="hidden" name="branchId" value={query.branchId || ""} />
      <TInput type="hidden" name="departmentId" value={query.departmentId || ""} />
      <TInput type="hidden" name="locationId" value={query.locationId || ""} />
    </>
  );
  return <div><PageTitle title={table.title} subtitle="Preview uses your current permission and scope. Export runs that check again." />{banner}<form className="toolbar"><label className="field"><Tx text={"From"} /><TInput name="from" type="date" defaultValue={query.from || bounds.start} /></label><label className="field"><Tx text={"To"} /><TInput name="to" type="date" defaultValue={query.to || bounds.end} /></label><label className="field"><Tx text={"Branch"} /><select name="branchId" defaultValue={query.branchId || ""}><option value=""><Tx text={"All branches"} /></option>{data?.branches.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><div className="toolbar-actions"><button className="btn"><Tx text={"Preview"} /></button></div></form>{table.rows.length === 0 ? <div className="card empty"><Tx text={"No rows for this filter."} /></div> : <div className="card table-wrap"><table><thead><tr>{table.columns.map((column) => <th key={column}>{translate(ctx.locale, column)}</th>)}</tr></thead><tbody>{table.rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{STATUS_WORDS.has(cell) ? <Status value={cell} /> : cell}</td>)}</tr>)}</tbody></table></div>}<div className="page-actions"><form method="get" action={`/api/reports/${category}`}>{exportFields}<button className="btn secondary"><Tx text={"Export Excel"} /></button></form><form method="get" action={`/api/reports/${category}`}>{exportFields}<TInput type="hidden" name="format" value="pdf" /><button className="btn secondary"><Tx text={"Export PDF"} /></button></form></div></div>;
}

async function SettingsModule({ path, companyId, ctx, query, banner, data }: { path: string; companyId: string; ctx: Awaited<ReturnType<typeof requireUser>>; query: Record<string, string | undefined>; banner: React.ReactNode; data: Awaited<ReturnType<typeof lookups>> | null }) {
  if (path === "settings/roles") redirect("/settings/permissions");
  if (path === "platform/tenants") {
    if (!hasPerm(ctx, "settings.platform")) return notFound();
    const companies = await prisma.company.findMany({ include: { _count: { select: { users: true } } } });
    return <div><PageTitle title="Platform Administration" />{banner}<div className="card"><div className="record-list">{companies.map((company) => <p className="record" key={company.id}><strong>{company.name}</strong><span>{company._count.users} {translate(ctx.locale, "users")}</span></p>)}</div></div><form action={tenantAction} className="card stack-form"><label className="field"><Tx text={"Company name"} /><TInput name="name" placeholder="Company name" required /></label><label className="field"><Tx text={"Admin email"} /><TInput name="email" type="email" placeholder="Admin email" required /></label><button className="btn"><Tx text={"Create tenant"} /></button></form></div>;
  }
  if (path === "settings/audit" && hasPerm(ctx, "settings.audit")) {
    const rows = await prisma.auditLog.findMany({ where: ctx.companyId ? { companyId } : {}, orderBy: { createdAt: "desc" }, take: 200 });
    return <div><PageTitle title="Audit Log" />{banner}<div className="card table-wrap">{rows.length === 0 ? <p className="empty"><Tx text={"No audit events yet."} /></p> : <table><thead><tr><th><Tx text={"When"} /></th><th><Tx text={"Action"} /></th><th><Tx text={"Record"} /></th><th><Tx text={"Detail"} /></th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td><td>{translate(ctx.locale, row.action)}</td><td>{translate(ctx.locale, row.entity)}</td><td>{translate(ctx.locale, row.detail)}</td></tr>)}</tbody></table>}</div></div>;
  }
  if (path === "settings/security" && hasPerm(ctx, "settings.security")) {
    const company = companyId ? await prisma.company.findUnique({ where: { id: companyId } }) : null;
    const platform = await prisma.platformSetting.findUnique({ where: { id: 1 } });
    const source = company || platform;
    return <div><PageTitle title="Security Settings" subtitle="Sign-in uses email and password. Payslip access asks for the password again. MFA is not used." />{banner}<form action={securityAction} className="card stack-form"><label className="field"><Tx text={"Minimum length"} /><TInput name="minLength" type="number" defaultValue={source?.passwordMinLength ?? 8} /></label><label><TInput name="requireUpper" type="checkbox" defaultChecked={source?.requireUpper ?? true} /> <Tx text={"Uppercase"} /></label><label><TInput name="requireLower" type="checkbox" defaultChecked={source?.requireLower ?? true} /> <Tx text={"Lowercase"} /></label><label><TInput name="requireDigit" type="checkbox" defaultChecked={source?.requireDigit ?? true} /> <Tx text={"Digit"} /></label><label className="field"><Tx text={"Session timeout (minutes)"} /><TInput name="sessionTimeoutMin" type="number" defaultValue={source?.sessionTimeoutMin ?? 480} /></label><label className="field"><Tx text={"Failed sign-ins before lock"} /><TInput name="maxFailedLogins" type="number" defaultValue={source?.maxFailedLogins ?? 5} /></label><label className="field"><Tx text={"Lockout (minutes)"} /><TInput name="lockoutMin" type="number" defaultValue={source?.lockoutMin ?? 15} /></label><label className="field"><Tx text={"Temporary password hours"} /><TInput name="tempPasswordHours" type="number" defaultValue={source?.tempPasswordHours ?? 24} /></label><button className="btn"><Tx text={"Save security"} /></button></form></div>;
  }
  if (path === "settings/matrix" && data && hasPerm(ctx, "settings.roles")) {
    return <div><PageTitle title="User Access Matrix" />{banner}<div className="card table-wrap"><table><thead><tr><th><Tx text={"Role"} /></th><th><Tx text={"Scope"} /></th><th><Tx text={"Layout"} /></th><th><Tx text={"Permissions"} /></th></tr></thead><tbody>{data.roles.map((role) => <tr key={role.id}><td>{role.name}</td><td>{role.dataScope}</td><td>{role.isCustom ? "standard" : role.layout}</td><td>{permissionLabelList(role.permissions).map((label) => translate(ctx.locale, label)).join(", ")}</td></tr>)}</tbody></table></div></div>;
  }
  if ((path === "settings/roles" || path === "settings/permissions") && data && hasPerm(ctx, "settings.roles")) {
    if (path.endsWith("permissions") && query.role) {
      const editing = data.roles.find((role) => role.id === query.role);
      if (!editing) return <div><PageTitle title="Permission Management" />{banner}<div className="card"><Tx text="That role was not found." /></div></div>;
      const account = query.user ? await prisma.user.findFirst({ where: { id: query.user, companyId }, include: { employee: true } }) : null;
      let permissions: string[] = [];
      try {
        const parsed = JSON.parse(editing.permissions) as unknown;
        if (Array.isArray(parsed)) permissions = parsed.filter((item): item is string => typeof item === "string");
      } catch { permissions = []; }
      return <div><PageTitle title="Permission Management" subtitle="Each user has one role. Saving here updates that role for every user who has it." />{banner}<RoleAccessEditor userId={account?.id || ""} userName={account?.employee?.fullName || account?.email || ""} roleId={editing.id} roleName={editing.name} dataScope={editing.dataScope} scopeRefId={editing.scopeRefId} permissions={permissions} confirmText={translate(ctx.locale, "This change updates the role. Every user with this role gets the new access.")} /><p className="hint"><Link href="/settings/permissions"><Tx text="New custom role" /></Link></p><WorkflowBoard ctx={ctx} /></div>;
    }
    return <div><PageTitle title={path.endsWith("permissions") ? "Permission Management" : "Role Management"} subtitle="Each user has one role. Custom roles use the standard overview and only the permissions you tick." />{banner}<form action={roleAction} className="card stack-form"><label className="field"><Tx text={"Existing role"} /><select name="id"><option value=""><Tx text={"New custom role"} /></option>{data.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="field"><Tx text={"Role name"} /><TInput name="name" placeholder="Role name" /></label><label className="field"><Tx text={"Data scope"} /><select name="dataScope"><option value="SELF"><Tx text="Self" /></option><option value="DIRECT_REPORTS"><Tx text="Direct reports" /></option><option value="DEPARTMENT"><Tx text="Department" /></option><option value="BRANCH"><Tx text="Branch" /></option><option value="COMPANY"><Tx text="Company" /></option></select></label><label className="field"><Tx text={"Scope reference"} /><select name="scopeRefId"><option value=""><Tx text={"Scope reference"} /></option>{data.departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}{data.branches.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label><PermissionGrid /><button className="btn"><Tx text={"Save role"} /></button></form>{path.endsWith("permissions") ? <WorkflowBoard ctx={ctx} /> : null}</div>;
  }
  if (path === "settings/users" && data && hasPerm(ctx, "settings.users")) {
    const users = await prisma.user.findMany({ where: { companyId }, include: { role: true, employee: true } });
    const temporary = query.ok?.match(/^Temporary password for (.+): (.+)$/);
    return <div><PageTitle title="User Management" subtitle="A user receives exactly one role." />{temporary ? <TempPasswordNotice account={temporary[1]} password={temporary[2]} /> : banner}<div className="card table-wrap"><table><thead><tr><th><Tx text={"Email"} /></th><th><Tx text={"Role"} /></th><th><Tx text={"Employee"} /></th><th><Tx text={"Status"} /></th><th></th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td><Link href={`/settings/users/${user.id}`}>{user.email}</Link></td><td>{user.role.name}</td><td>{user.employee?.fullName || "—"}</td><td><Status value={user.status} /></td><td><ResetPasswordButton userId={user.id} confirmText={translate(ctx.locale, "Reset this user's password? A temporary password is shown once.")} /></td></tr>)}</tbody></table></div><form action={userAction} className="card stack-form" style={{ marginTop: 12 }}><label className="field"><Tx text={"Email"} /><TInput name="email" type="email" required /></label><label className="field"><Tx text={"Role"} /><select name="roleId" required>{data.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}</select></label><label className="field"><Tx text={"Employee"} /><select name="employeeId"><option value=""><Tx text={"No employee link"} /></option>{data.employees.map((row) => <option key={row.id} value={row.id}>{row.fullName}</option>)}</select></label><label className="field"><Tx text={"Status"} /><select name="status"><option value="ACTIVE"><Tx text={"Active"} /></option><option value="DISABLED"><Tx text={"Disabled"} /></option></select></label><button className="btn"><Tx text={"Create user"} /></button></form></div>;
  }
  return notFound();
}
