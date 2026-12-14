"use client";

import { goalDraftAction, goalOfficialSubmitAction } from "@/app/actions";
import { useT } from "@/components/locale";
import { KPI_WEIGHT_LIMIT } from "@/lib/domain";
import { useState } from "react";

export type WeightSlice = { id: string; employeeId: string; period: string; weight: number };

export function weightUsed(rows: WeightSlice[], employeeId: string, period: string, exceptId = "") {
  return rows.filter((row) => row.employeeId === employeeId && row.period === period && row.id !== exceptId).reduce((sum, row) => sum + row.weight, 0);
}

export function OfficialKpiForm({ people, weights, month, approverName, approverBlock }: { people: { id: string; fullName: string }[]; weights: WeightSlice[]; month: string; approverName: string; approverBlock: string }) {
  const t = useT();
  const [employeeId, setEmployeeId] = useState(people[0]?.id || "");
  const [period, setPeriod] = useState(month);
  const [weight, setWeight] = useState(0);
  const existing = weightUsed(weights, employeeId, period);
  const total = existing + (Number.isFinite(weight) ? weight : 0);
  const remaining = 100 - total;
  const over = total > 100;
  return (
    <form action={goalDraftAction} className="tone-card teal" style={{ marginBottom: 14 }}>
      <input type="hidden" name="return" value="/goals" />
      <p className="section-label">{t("Official KPI")}</p>
      <div className="form-grid">
        <label className="field">{t("Person")}
          <select name="employeeId" required value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}>
            {people.map((person) => <option key={person.id} value={person.id}>{person.fullName}</option>)}
          </select>
        </label>
        <label className="field">{t("Assessment period")}<input name="assessmentPeriod" type="month" required value={period} onChange={(event) => setPeriod(event.target.value)} /></label>
        <label className="field">{t("Title")}<input name="title" required /></label>
        <label className="field">{t("Measure")}<input name="metric" required /></label>
        <label className="field">{t("Target")}<input name="target" type="number" min={0.01} step="0.01" required /></label>
        <label className="field">{t("Unit")}<input name="unit" /></label>
        <label className="field">{t("Weight")}<input name="weight" type="number" min={1} max={100} step={1} required value={weight || ""} onChange={(event) => setWeight(Number(event.target.value))} /></label>
        <label className="field">{t("Direction")}
          <select name="direction" defaultValue="HIGHER">
            <option value="HIGHER">{t("Higher is better")}</option>
            <option value="LOWER">{t("Lower is better")}</option>
            <option value="MILESTONE">{t("Milestone")}</option>
          </select>
        </label>
        <label className="field">{t("Start")}<input name="startDate" type="date" required /></label>
        <label className="field">{t("End")}<input name="endDate" type="date" required /></label>
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <p className="section-label">{t("KPI weight allocation")}</p>
        <div className="form-grid">
          <p><span className="hint">{t("Existing weight")}</span><br /><strong>{existing}%</strong></p>
          <p><span className="hint">{t("New weight")}</span><br /><strong>{weight || 0}%</strong></p>
          <p><span className="hint">{t("Total weight")}</span><br /><strong>{total}%</strong></p>
          <p><span className="hint">{t("Remaining weight")}</span><br /><strong>{remaining}%</strong></p>
        </div>
        <div className="meter-track"><div className="meter-fill" style={{ width: `${Math.max(0, Math.min(100, total))}%` }} /></div>
        <p className="hint">{t("Available weight after this assignment")}: {remaining}%.</p>
        {over ? <p className="hint">{t(KPI_WEIGHT_LIMIT)}</p> : null}
      </div>
      <div className="form-actions">
        <button className="btn secondary" type="submit">{t("Save draft")}</button>
        <button className="btn" type="submit" formAction={goalOfficialSubmitAction} disabled={over || Boolean(approverBlock)}>{t("Submit for approval")}</button>
      </div>
      {approverName ? <p className="hint">{t("Approver")}: {approverName}</p> : null}
      {approverBlock ? <p className="hint">{t(approverBlock)}</p> : null}
    </form>
  );
}
