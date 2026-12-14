"use client";

import { useState } from "react";
import { TInput, Tx, useT } from "@/components/locale";

type Policy = {
  payMethod: string;
  multiplier: number;
  hourlyDivisor: number;
  fixedHourlyRate: number;
  weekdayRate: number;
  weekendRate: number;
  nationalRate: number;
  jointRate: number;
  companyRate: number;
} | null;

export function OvertimePolicyFields({ policy }: { policy: Policy }) {
  const t = useT();
  const [method, setMethod] = useState(policy?.payMethod === "DAY_RATE" || policy?.payMethod === "FIXED_HOURLY" ? policy.payMethod : "FORMULA");
  return (
    <>
      <label className="field">
        <Tx text={"Overtime pay method"} />
        <select name="payMethod" value={method} onChange={(event) => setMethod(event.target.value)}>
          <option value="FORMULA">{t("Based on formula")}</option>
          <option value="FIXED_HOURLY">{t("Fixed hourly amount")}</option>
          <option value="DAY_RATE">{t("Amount by day type")}</option>
        </select>
      </label>
      <p className="hint"><Tx text={"The day type comes from the Holiday Calendar and the employee's schedule. Personal leave does not change it. A fixed or day rate is not added on top of the formula, and it cannot pay less than the formula."} /></p>
      {method === "FORMULA" ? (
        <>
          <label className="field"><Tx text={"Multiplier"} /><TInput name="multiplier" type="number" step="0.1" defaultValue={policy?.multiplier ?? 1.5} /></label>
          <label className="field"><Tx text={"Hourly divisor"} /><TInput name="hourlyDivisor" type="number" defaultValue={policy?.hourlyDivisor ?? 173} /></label>
        </>
      ) : (
        <>
          <TInput type="hidden" name="multiplier" value={policy?.multiplier ?? 1.5} />
          <TInput type="hidden" name="hourlyDivisor" value={policy?.hourlyDivisor ?? 173} />
        </>
      )}
      {method === "FIXED_HOURLY" ? (
        <label className="field"><Tx text={"Fixed hourly overtime (IDR)"} /><TInput name="fixedHourlyRate" type="number" min={0} required defaultValue={policy?.fixedHourlyRate || ""} /></label>
      ) : (
        <TInput type="hidden" name="fixedHourlyRate" value={policy?.fixedHourlyRate ?? 0} />
      )}
      {method === "DAY_RATE" ? (
        <div className="table-wrap">
          <table>
            <thead><tr><th><Tx text={"Day type"} /></th><th><Tx text={"Hourly rate (Rp)"} /></th></tr></thead>
            <tbody>
              <tr><td><Tx text={"Weekday"} /><p className="hint"><Tx text={"Regular workday"} /></p></td><td><TInput name="weekdayRate" type="number" min={0} defaultValue={policy?.weekdayRate ?? 0} /></td></tr>
              <tr><td><Tx text={"Weekend"} /><p className="hint"><Tx text={"Weekly rest day"} /></p></td><td><TInput name="weekendRate" type="number" min={0} defaultValue={policy?.weekendRate ?? 0} /></td></tr>
              <tr><td><Tx text={"National holiday"} /><p className="hint"><Tx text={"National holiday"} /></p></td><td><TInput name="nationalRate" type="number" min={0} defaultValue={policy?.nationalRate ?? 0} /></td></tr>
              <tr><td><Tx text={"Joint leave"} /><p className="hint"><Tx text={"Applied joint leave"} /></p></td><td><TInput name="jointRate" type="number" min={0} defaultValue={policy?.jointRate ?? 0} /></td></tr>
              <tr><td><Tx text={"Company holiday"} /><p className="hint"><Tx text={"Company date"} /></p></td><td><TInput name="companyRate" type="number" min={0} defaultValue={policy?.companyRate ?? 0} /></td></tr>
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <TInput type="hidden" name="weekdayRate" value={policy?.weekdayRate ?? 0} />
          <TInput type="hidden" name="weekendRate" value={policy?.weekendRate ?? 0} />
          <TInput type="hidden" name="nationalRate" value={policy?.nationalRate ?? 0} />
          <TInput type="hidden" name="jointRate" value={policy?.jointRate ?? 0} />
          <TInput type="hidden" name="companyRate" value={policy?.companyRate ?? 0} />
        </>
      )}
    </>
  );
}
