"use client";

import { useMemo, useState } from "react";
import { Tx, TInput, useT } from "@/components/locale";
import { taxShareDefaultAction, taxShareEmployeeAction } from "@/app/actions";
import { TaxShareFields } from "@/components/tax-share-fields";

type Row = {
  id: string;
  code: string;
  name: string;
  department: string;
  position: string;
  mode: string;
  companyPercent: number;
  effectiveFrom: string;
  source: string;
};

function modeFor(percent: number) {
  if (percent <= 0) return "EMPLOYEE";
  if (percent >= 100) return "COMPANY";
  return "SHARED";
}

export function TaxShareEditor({ canEdit, companyPercent, effectiveFrom, employees }: { canEdit: boolean; companyPercent: number; effectiveFrom: string; employees: Row[] }) {
  const [company, setCompany] = useState(companyPercent);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [position, setPosition] = useState("");
  const [source, setSource] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [mode, setMode] = useState("DEFAULT");
  const [percent, setPercent] = useState(companyPercent);
  const [starts, setStarts] = useState(effectiveFrom);
  const t = useT();
  const departments = useMemo(() => [...new Set(employees.map((row) => row.department).filter(Boolean))], [employees]);
  const positions = useMemo(() => [...new Set(employees.map((row) => row.position).filter(Boolean))], [employees]);
  const shown = employees.filter((row) => {
    const needle = query.trim().toLowerCase();
    if (needle && !`${row.name} ${row.code}`.toLowerCase().includes(needle)) return false;
    if (department && row.department !== department) return false;
    if (position && row.position !== position) return false;
    if (source && row.source !== source) return false;
    return true;
  });
  const open = (row: Row) => {
    setEditing(row);
    setMode(row.mode || "DEFAULT");
    setPercent(row.mode === "DEFAULT" ? companyPercent : row.companyPercent);
    setStarts(row.effectiveFrom || effectiveFrom);
  };
  const choose = (next: string) => {
    setMode(next);
    if (next === "EMPLOYEE") setPercent(0);
    if (next === "COMPANY") setPercent(100);
    if (next === "DEFAULT") setPercent(companyPercent);
  };
  return (
    <div className="stack-form">
      <form action={taxShareDefaultAction} className="card stack-form">
        <p className="section-label"><Tx text="Company default policy" /></p>
        <TaxShareFields company={company} onCompany={setCompany} />
        <input type="hidden" name="companyPercent" value={company} />
        <label className="field"><Tx text="Effective from" /><TInput name="effectiveFrom" type="date" required defaultValue={effectiveFrom} /></label>
        <label className="field"><Tx text="Note" /><TInput name="note" placeholder="Change note" /></label>
        {canEdit ? <button className="btn" type="submit"><Tx text="Save default" /></button> : <p className="hint"><Tx text="You can view this setting. Saving needs tax configuration permission." /></p>}
      </form>
      <p className="section-label"><Tx text="Employee tax sharing" /></p>
      <div className="toolbar">
        <label className="field"><Tx text="Search by employee name" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or employee ID" /></label>
        <label className="field"><Tx text="Department" /><select value={department} onChange={(event) => setDepartment(event.target.value)}><option value=""> </option>{departments.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label className="field"><Tx text="Position" /><select value={position} onChange={(event) => setPosition(event.target.value)}><option value=""> </option>{positions.map((name) => <option key={name}>{name}</option>)}</select></label>
        <label className="field"><Tx text="Setting source" /><select value={source} onChange={(event) => setSource(event.target.value)}><option value=""> </option><option value="Company default">{t("Company default")}</option><option value="Individual setting">{t("Individual setting")}</option></select></label>
      </div>
      <div className="table-wrap">
        <table>
          <thead><tr><th><Tx text="Employee ID" /></th><th><Tx text="Employee" /></th><th><Tx text="Department" /></th><th><Tx text="Position" /></th><th className="num"><Tx text="Company (%)" /></th><th className="num"><Tx text="Employee (%)" /></th><th><Tx text="Setting source" /></th><th><Tx text="Effective from" /></th><th><Tx text="Action" /></th></tr></thead>
          <tbody>
            {shown.map((row) => <tr key={row.id}><td>{row.code}</td><td>{row.name}</td><td>{row.department || "—"}</td><td>{row.position || "—"}</td><td className="num">{row.companyPercent}%</td><td className="num">{100 - row.companyPercent}%</td><td><Tx text={row.source} /></td><td>{row.effectiveFrom || "—"}</td><td>{canEdit ? <button className="btn secondary" type="button" onClick={() => open(row)}><Tx text="Edit" /></button> : null}</td></tr>)}
          </tbody>
        </table>
      </div>
      {editing ? (
        <form action={taxShareEmployeeAction} className="card stack-form">
          <p className="section-label"><Tx text="Edit tax share" /></p>
          <p>{editing.name}</p>
          <input type="hidden" name="employeeId" value={editing.id} />
          <input type="hidden" name="mode" value={mode} />
          <input type="hidden" name="companyPercent" value={mode === "DEFAULT" ? 0 : percent} />
          <p><Tx text="Tax share method" /></p>
          {[
            ["DEFAULT", "Follow the company default"],
            ["EMPLOYEE", "Borne fully by the employee"],
            ["COMPANY", "Borne fully by the company"],
            ["SHARED", "Shared"],
          ].map(([value, label]) => (
            <label key={value}><input type="radio" checked={mode === value} onChange={() => choose(value)} /> <Tx text={label} /></label>
          ))}
          {mode === "DEFAULT" ? <p className="hint"><Tx text="This employee uses the company default." /> {companyPercent}% / {100 - companyPercent}%</p> : (
            <TaxShareFields company={percent} onCompany={(value) => { setPercent(value); setMode(modeFor(value)); }} />
          )}
          <label className="field"><Tx text="Effective from" /><TInput name="effectiveFrom" type="date" required value={starts} onChange={(event) => setStarts(event.target.value)} /></label>
          <label className="field"><Tx text="Note" /><TInput name="note" placeholder="Change note" /></label>
          <div className="form-actions">
            <button className="btn secondary" type="button" onClick={() => setEditing(null)}><Tx text="Cancel" /></button>
            <button className="btn" type="submit"><Tx text="Save change" /></button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
