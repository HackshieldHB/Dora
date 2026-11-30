"use client";

import { useState } from "react";
import { componentAction } from "@/app/actions";
import { Tx, TInput } from "@/components/locale";
import { formatIdr } from "@/lib/format";
import { translate } from "@/lib/i18n";

type Level = { id: string; name: string; active: boolean };
type Row = { id: string; name: string; kind: string; calc: string; amount: number; active: boolean; scope: string; levelIds: string[]; effectiveFrom: string };
type Person = { levelId: string };

export function SalaryComponents({ locale, components, levels, employees }: { locale: string; components: Row[]; levels: Level[]; employees: Person[] }) {
  const [editing, setEditing] = useState<Row | null>(null);
  const levelName = new Map(levels.map((row) => [row.id, row.name]));
  const cards = [
    ["Total components", components.length, "receipt"],
    ["Active", components.filter((row) => row.active).length, "check"],
    ["Level-based", components.filter((row) => row.scope === "LEVEL").length, "users"],
  ] as const;
  return (
    <div>
      <div className="kpi-grid">
        {cards.map(([label, value, icon]) => (
          <div className="kpi tone-teal" key={label}>
            <div>
              <p className="kpi-label"><Tx text={label} /></p>
              <div className="kpi-value">{value}</div>
            </div>
            <span className="kpi-icon"><CardIcon name={icon} /></span>
          </div>
        ))}
      </div>
      <div className="card">
        {components.length === 0 ? <p className="empty"><Tx text="No components yet." /></p> : (
          <div className="table-wrap"><table><thead><tr><th><Tx text="Name" /></th><th><Tx text="Kind" /></th><th><Tx text="Calculation" /></th><th className="num"><Tx text="Amount" /></th><th><Tx text="Applies to" /></th><th><Tx text="Status" /></th><th><Tx text="Action" /></th></tr></thead><tbody>
            {components.map((row) => <tr key={row.id}><td>{row.name}</td><td><Tx text={row.kind === "DEDUCTION" ? "Deduction" : "Earning"} /></td><td><Tx text={row.calc === "PERCENT_BASIC" ? "Percent of basic" : "Fixed"} /></td><td className="num">{row.calc === "PERCENT_BASIC" ? `${row.amount}%` : formatIdr(row.amount)}</td><td>{row.scope === "LEVEL" ? row.levelIds.map((id) => levelName.get(id) || id).join(", ") : translate(locale, "All employees")}</td><td><Tx text={row.active ? "Active" : "Inactive"} /></td><td><button className="btn secondary" type="button" onClick={() => setEditing(row)}><Tx text="Edit" /></button></td></tr>)}
          </tbody></table></div>
        )}
        <ComponentForm key={editing?.id || "new"} locale={locale} levels={levels} employees={employees} editing={editing} onCancel={() => setEditing(null)} />
      </div>
    </div>
  );
}

function CardIcon({ name }: { name: "receipt" | "check" | "users" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const path = name === "check"
    ? "M8 12l3 3 5-6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18"
    : name === "users"
      ? "M16 19v-1a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v1M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2.2-2.9"
      : "M7 3h10v18l-2-1.5L13 21l-2-1.5L9 21l-2-1.5L5 21V5a2 2 0 0 1 2-2z";
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path {...common} d={path} /></svg>;
}

function ComponentForm({ locale, levels, employees, editing, onCancel }: { locale: string; levels: Level[]; employees: Person[]; editing: Row | null; onCancel: () => void }) {
  const [name, setName] = useState(editing?.name || "");
  const [kind, setKind] = useState(editing?.kind || "EARNING");
  const [calc, setCalc] = useState(editing?.calc || "FIXED");
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [scope, setScope] = useState(editing?.scope === "LEVEL" ? "LEVEL" : "ALL");
  const [selected, setSelected] = useState<string[]>(editing?.levelIds || []);
  const [effectiveFrom, setEffectiveFrom] = useState(editing?.effectiveFrom || "");
  const [active, setActive] = useState(editing ? editing.active : true);
  const choices = levels.filter((row) => row.active || selected.includes(row.id));
  const matched = scope === "ALL" ? employees.length : employees.filter((row) => selected.includes(row.levelId)).length;
  const scopeLabel = scope === "LEVEL" ? selected.map((id) => levels.find((row) => row.id === id)?.name || id).join(", ") : translate(locale, "All employees");
  function toggle(id: string, on: boolean) {
    setSelected((current) => on ? [...new Set([...current, id])] : current.filter((item) => item !== id));
  }
  return (
    <form action={componentAction} className="inset">
      <p className="section-label"><Tx text={editing ? "Edit component" : "Add component"} /></p>
      {editing ? <TInput type="hidden" name="id" value={editing.id} /> : null}
      <label className="field"><Tx text="Name" /><TInput name="name" required value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="field"><Tx text="Kind" /><select name="kind" value={kind} onChange={(event) => setKind(event.target.value)}><option value="EARNING">{translate(locale, "Earning")}</option><option value="DEDUCTION">{translate(locale, "Deduction")}</option></select></label>
      <label className="field"><Tx text="Calculation" /><select name="calc" value={calc} onChange={(event) => setCalc(event.target.value)}><option value="FIXED">{translate(locale, "Fixed")}</option><option value="PERCENT_BASIC">{translate(locale, "Percent of basic")}</option></select></label>
      <label className="field"><Tx text="Amount" /><TInput name="amount" type="number" required value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
      <p className="section-label"><Tx text="Salary component application" /></p>
      <label className="field"><Tx text="Applies to" /><select name="scope" value={scope} onChange={(event) => setScope(event.target.value)}><option value="ALL">{translate(locale, "All employees")}</option><option value="LEVEL">{translate(locale, "Based on job level")}</option></select></label>
      {scope === "LEVEL" ? (
        <fieldset className="stack-form">
          <p className="hint"><Tx text="Choose employee levels" /> · {selected.length} <Tx text="levels selected" /></p>
          <label><input type="checkbox" checked={choices.length > 0 && choices.every((row) => selected.includes(row.id))} onChange={(event) => setSelected(event.target.checked ? choices.map((row) => row.id) : [])} /> <Tx text="Select all" /></label>
          {choices.map((row) => <label key={row.id}><input type="checkbox" name="levelId" value={row.id} checked={selected.includes(row.id)} onChange={(event) => toggle(row.id, event.target.checked)} /> {row.name}{row.active ? "" : ` (${translate(locale, "Inactive")})`}</label>)}
        </fieldset>
      ) : null}
      <label className="field"><Tx text="Effective from" /><TInput name="effectiveFrom" type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} /></label>
      <label><input type="checkbox" name="active" value="true" checked={active} onChange={(event) => setActive(event.target.checked)} /> <Tx text="Component is active" /></label>
      <div className="card inset">
        <p className="section-label"><Tx text="Application summary" /></p>
        <p>{name || "—"} · {calc === "PERCENT_BASIC" ? `${amount || 0}%` : formatIdr(Number(amount) || 0)} · {translate(locale, kind === "DEDUCTION" ? "Deduction" : "Earning")}</p>
        <p className="hint">{scopeLabel}{effectiveFrom ? ` · ${effectiveFrom}` : ""} · {translate(locale, active ? "Active" : "Inactive")}</p>
        <p className="hint">{matched} / {employees.length} <Tx text="employees match this scope" /></p>
      </div>
      <div className="form-actions"><button className="btn" type="submit"><Tx text={editing ? "Save change" : "Add component"} /></button>{editing ? <button className="btn secondary" type="button" onClick={onCancel}><Tx text="Cancel" /></button> : null}</div>
    </form>
  );
}
