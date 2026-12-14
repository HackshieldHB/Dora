"use client";

import { Tx } from "@/components/locale";

export function TaxShareFields({ company, onCompany }: { company: number; onCompany: (value: number) => void }) {
  const next = Math.min(100, Math.max(0, Math.round(company || 0)));
  const employee = 100 - next;
  return (
    <>
      <div className="profile-board">
        <label className="field"><Tx text="Borne by the company (%)" /><input type="number" min={0} max={100} value={next} onChange={(event) => onCompany(Number(event.target.value || 0))} /></label>
        <label className="field"><Tx text="Borne by the employee (%)" /><input value={`${employee}%`} readOnly /></label>
      </div>
      <input type="range" min={0} max={100} value={next} aria-label="Company percentage" onChange={(event) => onCompany(Number(event.target.value))} />
      <div style={{ display: "flex", height: 8, borderRadius: 99, overflow: "hidden" }}>
        <span style={{ width: `${next}%`, background: "#0f766e" }} />
        <span style={{ width: `${employee}%`, background: "#94a3b8" }} />
      </div>
      <p><Tx text="Total percentage" />: 100%</p>
      <div className="form-actions">
        <button className="btn secondary" type="button" onClick={() => onCompany(0)}><Tx text="Borne by the employee" /></button>
        <button className="btn secondary" type="button" onClick={() => onCompany(50)}><Tx text="Shared 50/50" /></button>
        <button className="btn secondary" type="button" onClick={() => onCompany(100)}><Tx text="Borne by the company" /></button>
      </div>
    </>
  );
}
