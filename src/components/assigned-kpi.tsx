"use client";

import { kpiDecisionAction, kpiEvalDecisionAction, kpiReviewAction, kpiReviewReturnAction, kpiReviseAction, kpiReviseSubmitAction } from "@/app/actions";
import { ChoiceButtons } from "@/components/choice-buttons";
import { useT } from "@/components/locale";
import { Status } from "@/components/ui";
import { KPI_WEIGHT_LIMIT, assessmentPeriodOf, kpiAchievement, kpiCountsTowardWeight, kpiScorePoint, kpiWorkflowStatus, overallKpi, weightedKpiScore } from "@/lib/domain";
import { Fragment, useEffect, useMemo, useState } from "react";
import { weightUsed, type WeightSlice } from "@/components/official-kpi-form";

export type AssignedKpiRow = {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  title: string;
  metric: string;
  target: number;
  current: number;
  unit: string;
  weight: number;
  direction: string;
  startDate: string;
  endDate: string;
  assessmentPeriod: string;
  score: number;
  evalStatus: string;
  approvalStatus: string;
  status: string;
  progressNote: string;
  feedback: string;
  decisionNote: string;
  assignedBy: string;
  approver: string;
  canRevise: boolean;
  canReview: boolean;
  canDecide: boolean;
  canFinalize: boolean;
};

function amount(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

function periodLabel(period: string, locale: string) {
  const [year, month] = period.split("-");
  if (!year || !month) return period;
  return new Intl.DateTimeFormat(locale === "id" ? "id-ID" : "en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(Number(year), Number(month) - 1, 1)));
}

export function FocusKpi({ id }: { id: string }) {
  useEffect(() => {
    if (!id) return;
    document.getElementById(`kpi-${id}`)?.scrollIntoView({ block: "center" });
  }, [id]);
  return null;
}

export function AssignedKpiTable({ rows, weights, month, locale, focus }: { rows: AssignedKpiRow[]; weights: WeightSlice[]; month: string; locale: string; focus?: { period: string; kpi: string } }) {
  const t = useT();
  const focused = rows.find((row) => row.id === focus?.kpi);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [period, setPeriod] = useState(focus?.period || (focused ? assessmentPeriodOf(focused) : month));
  const [status, setStatus] = useState("");
  const [open, setOpen] = useState(focused ? `${focused.employeeId}:${assessmentPeriodOf(focused)}` : "");
  const departments = [...new Set(rows.map((row) => row.department).filter(Boolean))].sort();
  const periods = [...new Set([month, ...rows.map((row) => assessmentPeriodOf(row))])].sort().reverse();
  const groups = useMemo(() => {
    const map = new Map<string, AssignedKpiRow[]>();
    for (const row of rows) {
      const key = `${row.employeeId}:${assessmentPeriodOf(row)}`;
      map.set(key, [...(map.get(key) || []), row]);
    }
    return [...map.entries()].map(([key, items]) => {
      const first = items[0];
      const summary = overallKpi(items);
      return { key, items, employeeName: first.employeeName, department: first.department, period: assessmentPeriodOf(first), ...summary };
    }).sort((a, b) => a.employeeName.localeCompare(b.employeeName) || b.period.localeCompare(a.period));
  }, [rows]);
  useEffect(() => {
    if (!focus?.kpi) return;
    document.getElementById(`kpi-${focus.kpi}`)?.scrollIntoView({ block: "center" });
  }, [focus?.kpi]);
  const shown = groups.filter((group) => {
    if (period && group.period !== period) return false;
    if (department && group.department !== department) return false;
    if (status && group.status !== status) return false;
    if (query && !group.employeeName.toLowerCase().includes(query.trim().toLowerCase())) return false;
    return true;
  });
  const people = new Set(shown.map((group) => group.employeeName)).size;
  function clear() {
    setQuery("");
    setDepartment("");
    setPeriod(month);
    setStatus("");
    setOpen("");
  }
  return (
    <section className="card" style={{ marginBottom: 14 }}>
      <div className="meter-top"><strong>{t("Assigned KPI")}</strong><span className="hint">{people} {t("Employees")}</span></div>
      <div className="form-grid">
        <label className="field">{t("Search employee")}<input value={query} placeholder={t("Search employee")} onChange={(event) => setQuery(event.target.value)} /></label>
        <label className="field">{t("Department")}
          <select value={department} onChange={(event) => setDepartment(event.target.value)}>
            <option value="">{t("All departments")}</option>
            {departments.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="field">{t("Period")}
          <select value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="">{t("All periods")}</option>
            {periods.map((value) => <option key={value} value={value}>{periodLabel(value, locale)}</option>)}
          </select>
        </label>
        <label className="field">{t("Status")}
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">{t("All statuses")}</option>
            <option value="DRAFT">{t("Draft")}</option>
            <option value="ON_PROGRESS">{t("On Progress")}</option>
            <option value="DONE">{t("Done")}</option>
          </select>
        </label>
      </div>
      <button className="text-action" type="button" onClick={clear}>{t("Clear filter")}</button>
      <div className="table-wrap">
        <table>
          <thead><tr><th>{t("Employee")}</th><th>{t("Period")}</th><th>{t("Total KPI")}</th><th>{t("Weight")}</th><th>{t("Overall score")}</th><th>{t("Status")}</th><th></th></tr></thead>
          <tbody>
            {shown.length === 0 ? <tr><td colSpan={7}>{t("No assigned KPI in this period.")}</td></tr> : shown.map((group) => {
              const expanded = open === group.key;
              return (
                <Fragment key={group.key}>
                  <tr>
                    <td><button className="text-action" type="button" onClick={() => setOpen(expanded ? "" : group.key)}>{group.employeeName}</button><br /><span className="hint">{group.department || "—"}</span></td>
                    <td>{periodLabel(group.period, locale)}</td>
                    <td>{group.items.filter(kpiCountsTowardWeight).length}</td>
                    <td>{group.weight}%</td>
                    <td>
                      {group.invalid ? <Status value="INVALID_WEIGHT" /> : <><strong>{amount(group.total)}/100</strong><div className="meter-track"><div className="meter-fill" style={{ width: `${Math.max(0, Math.min(100, group.total))}%` }} /></div><span className="hint">{t(group.final ? "Final score" : "Provisional score")}</span></>}
                    </td>
                    <td><Status value={group.status} /></td>
                    <td><button className="text-action" type="button" onClick={() => setOpen(expanded ? "" : group.key)}>{expanded ? t("Hide detail") : t("View detail")}</button></td>
                  </tr>
                  {expanded ? (
                    <tr>
                      <td colSpan={7}>
                        <Detail group={group} locale={locale} weights={weights} />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Detail({ group, locale, weights }: { group: { items: AssignedKpiRow[]; employeeName: string; department: string; period: string; weight: number; total: number; invalid: boolean; final: boolean; status: string }; locale: string; weights: WeightSlice[] }) {
  const t = useT();
  const counted = group.items.filter(kpiCountsTowardWeight);
  const assigners = [...new Set(group.items.map((row) => row.assignedBy).filter(Boolean))].join(", ");
  const approvers = [...new Set(group.items.map((row) => row.approver).filter(Boolean))].join(", ");
  return (
    <div>
      <p><strong>{group.employeeName}</strong> · {group.department || "—"} · {periodLabel(group.period, locale)}</p>
      <p className="hint">{t("Assigned by")} {assigners || "—"} · {t("Approver")} {approvers || "—"}</p>
      <div className="form-grid">
        <p><span className="hint">{t("Total KPI")}</span><br /><strong>{counted.length}</strong></p>
        <p><span className="hint">{t("Total weight")}</span><br /><strong>{group.weight}%</strong></p>
        <p><span className="hint">{t("Overall score")}</span><br /><strong>{group.invalid ? t("Invalid weight") : `${amount(group.total)}/100`}</strong></p>
        <p><span className="hint">{t("Status")}</span><br /><Status value={group.status} /></p>
      </div>
      <p className="section-label">{t("KPI breakdown")}</p>
      {group.items.map((row, index) => <KpiDetail key={row.id} row={row} index={index + 1} weights={weights} />)}
      <p className="section-label">{t("Overall score calculation")}</p>
      <table>
        <thead><tr><th>{t("KPI")}</th><th>{t("Score")}</th><th>{t("Weight")}</th><th>{t("Weighted")}</th></tr></thead>
        <tbody>
          {counted.map((row) => {
            const point = kpiScorePoint(row);
            return <tr key={row.id}><td>{row.title}</td><td>{amount(point)}</td><td>{row.weight}%</td><td>{amount(weightedKpiScore(point, row.weight))}</td></tr>;
          })}
          <tr><td><strong>{t("Total")}</strong></td><td></td><td><strong>{group.weight}%</strong></td><td><strong>{group.invalid ? "—" : amount(group.total)}</strong></td></tr>
        </tbody>
      </table>
      <p><strong>{t(group.final ? "Final score" : "Provisional score")}</strong> {group.invalid ? t("Invalid weight") : `${amount(group.total)}/100`}</p>
      {group.invalid ? <p className="hint">{t(KPI_WEIGHT_LIMIT)}</p> : <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.max(0, Math.min(100, group.total))}%` }} /></div>}
    </div>
  );
}

function KpiDetail({ row, index, weights }: { row: AssignedKpiRow; index: number; weights: WeightSlice[] }) {
  const t = useT();
  const achievement = kpiAchievement(row.direction, row.target, row.current);
  const scored = row.evalStatus === "PENDING_FINAL" || row.evalStatus === "FINALIZED";
  const point = kpiScorePoint(row);
  const direction = row.direction === "LOWER" ? "Lower" : row.direction === "MILESTONE" ? "Milestone" : "Higher";
  const [weight, setWeight] = useState(row.weight);
  const [period, setPeriod] = useState(assessmentPeriodOf(row));
  const total = weightUsed(weights, row.employeeId, period, row.id) + (Number.isFinite(weight) ? weight : 0);
  return (
    <article className="card" id={`kpi-${row.id}`} style={{ marginBottom: 10 }}>
      <div className="meter-top"><strong>{index}. {row.title}</strong><Status value={kpiWorkflowStatus(row)} /></div>
      <p className="hint">{row.metric} · {row.startDate} – {row.endDate} · {t(direction)}</p>
      <div className="form-grid">
        <p><span className="hint">{t("Target")}</span><br /><strong>{amount(row.target)} {row.unit}</strong></p>
        <p><span className="hint">{t("Actual")}</span><br /><strong>{amount(row.current)} {row.unit}</strong></p>
        <p><span className="hint">{t("Weight")}</span><br /><strong>{row.weight}%</strong></p>
        <p><span className="hint">{t("Achievement")}</span><br /><strong>{amount(achievement)}%</strong></p>
        <p><span className="hint">{t("Evaluation score")}</span><br /><strong>{scored ? amount(row.score) : t("Not evaluated")}</strong></p>
        <p><span className="hint">{t("Weighted score")}</span><br /><strong>{amount(weightedKpiScore(point, row.weight))}</strong></p>
      </div>
      <p className="hint">{t("Achievement progress")} {amount(achievement)}%</p>
      <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.max(0, Math.min(100, achievement))}%` }} /></div>
      <p className="hint">{t("Employee note")}<br />{row.progressNote || "—"}</p>
      <p className="hint">{t("Feedback")}<br />{row.feedback || "—"}</p>
      <p className="hint">{t("Evaluation status")}: <Status value={row.evalStatus || "IN_PROGRESS"} /></p>
      {row.decisionNote && !row.canFinalize ? <p className="hint">{row.decisionNote}</p> : null}
      {row.canRevise ? (
        <form action={kpiReviseAction} className="form-grid">
          <input type="hidden" name="id" value={row.id} />
          <label className="field">{t("Title")}<input name="title" defaultValue={row.title} required /></label>
          <label className="field">{t("Measure")}<input name="metric" defaultValue={row.metric} required /></label>
          <label className="field">{t("Target")}<input name="target" type="number" min={0.01} step="0.01" defaultValue={row.target} required /></label>
          <label className="field">{t("Unit")}<input name="unit" defaultValue={row.unit} /></label>
          <label className="field">{t("Weight")}<input name="weight" type="number" min={1} max={100} step={1} value={weight} required onChange={(event) => setWeight(Number(event.target.value))} /></label>
          <label className="field">{t("Assessment period")}<input name="assessmentPeriod" type="month" required value={period} onChange={(event) => setPeriod(event.target.value)} /></label>
          <label className="field">{t("Direction")}
            <select name="direction" defaultValue={row.direction || "HIGHER"}>
              <option value="HIGHER">{t("Higher is better")}</option>
              <option value="LOWER">{t("Lower is better")}</option>
              <option value="MILESTONE">{t("Milestone")}</option>
            </select>
          </label>
          <label className="field">{t("Start")}<input name="startDate" type="date" defaultValue={row.startDate} required /></label>
          <label className="field">{t("End")}<input name="endDate" type="date" defaultValue={row.endDate} required /></label>
          {total > 100 ? <p className="hint">{t(KPI_WEIGHT_LIMIT)}</p> : null}
          <div className="form-actions">
            <button className="btn secondary" type="submit">{t("Save draft")}</button>
            <button className="btn" type="submit" formAction={kpiReviseSubmitAction} disabled={total > 100}>{t("Submit for approval")}</button>
          </div>
        </form>
      ) : null}
      {row.canReview ? (
        <form action={kpiReviewAction} className="stack-form">
          <input type="hidden" name="id" value={row.id} />
          <label className="field">{t("Score")}<input name="score" type="number" min={0} max={100} step={1} defaultValue={row.evalStatus === "EVAL_RETURNED" ? row.score : undefined} required /></label>
          <label className="field">{t("Feedback")}<textarea name="feedback" defaultValue={row.feedback} /></label>
          <label className="field">{t("Reason")}<textarea name="note" /></label>
          <div className="form-actions">
            <button className="btn" type="submit">{t("Send for final approval")}</button>
            <button className="btn secondary" type="submit" formAction={kpiReviewReturnAction}>{t("Return for revision")}</button>
          </div>
        </form>
      ) : null}
      {row.canFinalize ? (
        <form action={kpiEvalDecisionAction} className="stack-form">
          <input type="hidden" name="return" value="/goals" />
          <input type="hidden" name="period" value={assessmentPeriodOf(row)} />
          <input type="hidden" name="id" value={row.id} />
          <p className="section-label">{t("Final approval")}</p>
          <p className="hint">{t("Reason from manager")}<br />{row.decisionNote || "—"}</p>
          <label className="field">{t("Approval note")}<textarea name="note" placeholder={t("Enter approval note or reason")} /></label>
          <ChoiceButtons choices={[
            { value: "APPROVED", label: t("Approve") },
            { value: "REJECTED", label: t("Reject"), secondary: true },
            { value: "RETURNED", label: t("Return for revision"), secondary: true },
          ]} />
        </form>
      ) : null}
      {row.canDecide ? (
        <form action={kpiDecisionAction} className="stack-form">
          <input type="hidden" name="return" value="/goals" />
          <input type="hidden" name="id" value={row.id} />
          <label className="field">{t("Reason")}<textarea name="note" /></label>
          <ChoiceButtons choices={[
            { value: "APPROVED", label: t("Approve") },
            { value: "RETURNED", label: t("Return for revision"), secondary: true },
            { value: "REJECTED", label: t("Reject"), secondary: true },
          ]} />
        </form>
      ) : null}
    </article>
  );
}
