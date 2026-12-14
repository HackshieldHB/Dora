"use client";

import { useT } from "@/components/locale";
import { useEffect, useId, useRef, useState } from "react";

const QUOTA = "The number of assigned employees exceeds the available participant quota.";

export function TrainingAssignees({ employees }: { employees: { id: string; fullName: string }[] }) {
  const t = useT();
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);
  const gate = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [enrollment, setEnrollment] = useState("OPEN");
  const [capacity, setCapacity] = useState(0);

  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const sync = () => {
      const mode = form.querySelector<HTMLSelectElement>('select[name="enrollment"]')?.value || "OPEN";
      const quota = Number(form.querySelector<HTMLInputElement>('input[name="capacity"]')?.value || 0);
      setEnrollment(mode);
      setCapacity(Number.isFinite(quota) ? quota : 0);
      if (mode !== "ASSIGNED") setSelected([]);
    };
    sync();
    form.addEventListener("input", sync);
    form.addEventListener("change", sync);
    return () => {
      form.removeEventListener("input", sync);
      form.removeEventListener("change", sync);
    };
  }, []);

  const assigned = enrollment === "ASSIGNED";
  const over = assigned && capacity > 0 && selected.length > capacity;
  const names = new Map(employees.map((person) => [person.id, person.fullName]));
  const shown = employees.filter((person) => person.fullName.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    gate.current?.setCustomValidity(over ? t(QUOTA) : "");
  }, [over, t]);

  function toggle(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  return (
    <div className="field" ref={root} style={assigned ? { gridColumn: "1 / -1" } : undefined}>
      {assigned ? (
        <>
          <span>{t("Assign an employee")}</span>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {selected.length === 0 ? <span className="hint">{t("Assign at least one employee.")}</span> : selected.map((id) => (
                  <button key={id} className="btn secondary" type="button" onClick={() => toggle(id)}>{names.get(id) || id} ×</button>
                ))}
              </div>
              <span className="hint">{selected.length} / {capacity} {t("participants")}</span>
            </div>
            <button className="btn secondary" type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)} style={{ marginTop: 8 }}>
              {open ? t("Done") : t("Search employee")}
            </button>
            {open ? (
              <div id={panelId} style={{ marginTop: 8 }}>
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("Search by employee name")} />
                <div style={{ maxHeight: 180, overflow: "auto", marginTop: 8 }}>
                  {shown.map((person) => (
                    <label key={person.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "4px 0" }}>
                      <input type="checkbox" checked={selected.includes(person.id)} onChange={() => toggle(person.id)} />
                      <span>{person.fullName}</span>
                    </label>
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", marginTop: 8 }}>
                  <span className="hint">{selected.length} {t("employees selected")}</span>
                  <button className="btn" type="button" onClick={() => setOpen(false)}>{t("Done")}</button>
                </div>
              </div>
            ) : null}
            <p className="hint">{t("Remaining quota")}: {Math.max(0, capacity - selected.length)} {t("participants")}</p>
            {over ? <p className="hint">{t(QUOTA)}</p> : null}
          </div>
          {selected.map((id) => <input key={id} type="hidden" name="employeeId" value={id} />)}
          <input ref={gate} tabIndex={-1} aria-hidden="true" required={selected.length === 0} defaultValue="" style={{ position: "absolute", opacity: 0, height: 0, width: 0 }} />
        </>
      ) : null}
    </div>
  );
}
