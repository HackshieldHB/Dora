"use client";

import { useEffect, useState } from "react";
import { deletePeriodAction, periodAction } from "@/app/actions";
import { TInput, Tx, useT } from "@/components/locale";
import { Status } from "@/components/ui";
import { periodRestriction } from "@/lib/payroll-flow";

export type PeriodRow = {
  id: string;
  name: string;
  kind: string;
  status: string;
  payslipPublished: boolean;
  startDate: string;
  endDate: string;
  cutoffDate: string;
  payDate: string;
  worked: boolean;
};

function kindLabel(kind: string) {
  if (kind === "BONUS") return "Bonus";
  if (kind === "THR") return "THR";
  if (kind === "ADJUSTMENT") return "Adjustment";
  return "Regular";
}

export function PayrollPeriods({ periods, canManage }: { periods: PeriodRow[]; canManage: boolean }) {
  const t = useT();
  const [editing, setEditing] = useState<PeriodRow | null>(null);
  const [deleting, setDeleting] = useState<PeriodRow | null>(null);
  const [kind, setKind] = useState("REGULAR");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [ack, setAck] = useState(false);
  useEffect(() => {
    setKind(editing?.kind || "REGULAR");
    setStartDate(editing?.startDate || "");
    setEndDate(editing?.endDate || "");
  }, [editing]);
  useEffect(() => setAck(false), [deleting]);
  const showImpact = Boolean(editing && editing.worked && (kind !== editing.kind || startDate !== editing.startDate || endDate !== editing.endDate));
  return (
    <div className="card">
      {periods.length === 0 ? <p className="empty"><Tx text="No payroll periods yet." /></p> : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th><Tx text="Name" /></th>
                <th><Tx text="Kind" /></th>
                <th><Tx text="Status" /></th>
                <th><Tx text="Payslips" /></th>
                {canManage ? <th><Tx text="Action" /></th> : null}
              </tr>
            </thead>
            <tbody>
              {periods.map((period) => {
                const restriction = periodRestriction(period.status, period.payslipPublished);
                return (
                  <tr key={period.id}>
                    <td>{period.name}</td>
                    <td><Tx text={kindLabel(period.kind)} /></td>
                    <td><Status value={period.status} /></td>
                    <td><Tx text={period.payslipPublished ? "Published" : "Not published"} /></td>
                    {canManage ? (
                      <td>
                        {restriction ? <span className="hint"><Tx text="Restricted" />. <Tx text={restriction} /></span> : (
                          <div className="row-actions">
                            <button className="btn secondary" type="button" onClick={() => setEditing(period)}><Tx text="Edit" /></button>
                            <button className="text-action" type="button" onClick={() => setDeleting(period)}><Tx text="Delete" /></button>
                          </div>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {canManage ? (
        <form action={periodAction} className="inset" key={editing?.id || "new"}>
          <p className="section-label"><Tx text={editing ? "Edit payroll period" : "Add payroll period"} /></p>
          {editing ? <TInput type="hidden" name="id" value={editing.id} /> : null}
          <label className="field"><Tx text="Name" /><TInput name="name" placeholder="Period name" required defaultValue={editing?.name || ""} /></label>
          <label className="field"><Tx text="Kind" />
            <select name="kind" value={kind} onChange={(event) => setKind(event.target.value)}>
              <option value="REGULAR">{t("Regular")}</option>
              <option value="THR">THR</option>
              <option value="BONUS">{t("Bonus")}</option>
              {editing?.kind === "ADJUSTMENT" ? <option value="ADJUSTMENT">{t("Adjustment")}</option> : null}
            </select>
          </label>
          <label className="field"><Tx text="Start" /><TInput name="startDate" type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
          <label className="field"><Tx text="End" /><TInput name="endDate" type="date" required value={endDate} onChange={(event) => setEndDate(event.target.value)} /></label>
          <label className="field"><Tx text="Cutoff" /><TInput name="cutoffDate" type="date" required defaultValue={editing?.cutoffDate || ""} /></label>
          <label className="field"><Tx text="Pay date" /><TInput name="payDate" type="date" required defaultValue={editing?.payDate || ""} /></label>
          {showImpact ? (
            <label className="choice" style={{ gridColumn: "1 / -1" }}>
              <input type="checkbox" name="confirmImpact" value="yes" required />
              <span><Tx text="Changing the period details will affect the payroll result. Process the payroll again after the change is saved." /></span>
            </label>
          ) : null}
          <div className="form-actions">
            <button className="btn" type="submit"><Tx text={editing ? "Save change" : "Create period"} /></button>
            {editing ? <button className="btn secondary" type="button" onClick={() => setEditing(null)}><Tx text="Cancel" /></button> : null}
          </div>
        </form>
      ) : null}
      {deleting ? (
        <div className="schedule-layer" onClick={() => setDeleting(null)}>
          <form action={deletePeriodAction} className="card schedule-dialog" onClick={(event) => event.stopPropagation()}>
            <h2><Tx text="Delete this payroll period?" /></h2>
            <p><Tx text="Are you sure you want to delete this payroll period?" /></p>
            <p><strong>{deleting.name}</strong></p>
            <p className="hint"><Tx text="Kind" />: <Tx text={kindLabel(deleting.kind)} /></p>
            <p className="hint"><Tx text="Status" />: <Status value={deleting.status} /></p>
            <p className="hint"><Tx text="Payslips" />: <Tx text={deleting.payslipPublished ? "Published" : "Not published"} /></p>
            {deleting.worked ? <p className="banner warn"><Tx text="Unfinalized payroll results for this period will also be cancelled. Employee records and salary components will not be deleted." /></p> : null}
            <TInput type="hidden" name="id" value={deleting.id} />
            <label className="choice">
              <input type="checkbox" name="confirm" value="yes" checked={ack} onChange={(event) => setAck(event.target.checked)} />
              <span><Tx text="I understand the effect of deleting this payroll period." /></span>
            </label>
            <div className="schedule-actions">
              <button className="btn secondary" type="button" onClick={() => setDeleting(null)}><Tx text="Cancel" /></button>
              <button className="btn" type="submit" disabled={!ack}><Tx text="Delete period" /></button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
