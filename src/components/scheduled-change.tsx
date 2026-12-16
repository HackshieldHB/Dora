"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cancelEmploymentAction } from "@/app/actions";
import { TInput, useT } from "@/components/locale";

export function ScheduledChangeNotice({
  effectiveDate,
  rows,
  employeeId,
  eventId,
  canManage,
}: {
  effectiveDate: string;
  rows: { label: string; current: string; scheduled: string }[];
  employeeId: string;
  eventId: string;
  canManage: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <div className="schedule-indicator-wrap">
      <div className="banner warn schedule-indicator">
        <span><span className="schedule-mark" aria-hidden="true">!</span>{t("Scheduled change")} · {t("Waiting for the effective date")}</span>
        <button type="button" className="schedule-link" onClick={() => setOpen(true)}>{t("View comparison")}</button>
      </div>
      {open && mounted ? createPortal(
        <div className="schedule-layer" onClick={() => setOpen(false)}>
          <div className="card schedule-dialog" role="dialog" aria-modal="true" aria-labelledby={`compare-${eventId}`} onClick={(event) => event.stopPropagation()}>
            <h2 id={`compare-${eventId}`}>{t("Employee data comparison")}</h2>
            <p className="banner warn">{t("The scheduled change applies on")} {effectiveDate}</p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{t("Attribute")}</th>
                    <th>{t("Current data")}</th>
                    <th>{t("Scheduled data")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label}>
                      <td>{t(row.label)}</td>
                      <td>{t(row.current)}</td>
                      <td>{t(row.scheduled)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="schedule-actions">
              {canManage ? (
                <form action={cancelEmploymentAction}>
                  <TInput type="hidden" name="employeeId" value={employeeId} />
                  <TInput type="hidden" name="eventId" value={eventId} />
                  <button className="btn secondary" type="submit">{t("Cancel scheduled change")}</button>
                </form>
              ) : null}
              <button className="btn" type="button" onClick={() => setOpen(false)}>{t("Close")}</button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </div>
  );
}
