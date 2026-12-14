"use client";

import { useState } from "react";
import { Tx, TInput } from "@/components/locale";

export function EffectiveDateChoice() {
  const [mode, setMode] = useState<"now" | "date">("now");
  return (
    <div style={{ gridColumn: "1 / -1" }}>
      <p className="section-label"><Tx text="When the change takes effect" /></p>
      <div className="timing-grid">
        <label className={mode === "now" ? "timing-card on" : "timing-card"}>
          <input type="radio" name="timing" value="now" checked={mode === "now"} onChange={() => setMode("now")} />
          <strong><Tx text="Apply now" /></strong>
          <span><Tx text="The change becomes the active record as soon as it is saved." /></span>
        </label>
        <label className={mode === "date" ? "timing-card on" : "timing-card"}>
          <input type="radio" name="timing" value="date" checked={mode === "date"} onChange={() => setMode("date")} />
          <strong><Tx text="Effective date" /></strong>
          <span><Tx text="The change is scheduled and becomes active on the selected date." /></span>
        </label>
      </div>
      {mode === "date" ? (
        <div className="timing-note">
          <label className="field"><Tx text="Effective date of the change" /><TInput name="effectiveDate" type="date" required /></label>
          <p className="hint"><Tx text="This change stays inactive until the effective date." /></p>
        </div>
      ) : null}
      <div className="form-actions" style={{ justifyContent: "flex-end", marginTop: 12 }}>
        <span className="hint" style={{ marginRight: "auto" }}><Tx text="Check the data again before saving." /></span>
        <button className="btn secondary" type="reset" onClick={() => setMode("now")}><Tx text="Reset" /></button>
        <button className="btn" type="submit"><Tx text="Save change" /></button>
      </div>
    </div>
  );
}
