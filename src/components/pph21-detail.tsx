"use client";

import { useState } from "react";
import { Tx } from "@/components/locale";
import { formatIdr } from "@/lib/format";
import type { Pph21View } from "@/lib/domain";

function rateText(rate: number) {
  const percent = rate * 100;
  const rounded = Math.round(percent * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded.toFixed(0) : String(rounded)}%`;
}

export function Pph21Detail({ tax }: { tax: Pph21View }) {
  const [open, setOpen] = useState(false);
  const { detail } = tax;
  const rates = detail.brackets.length
    ? [...new Set(detail.brackets.map((span) => rateText(span.rate)))].join(" · ")
    : detail.rate == null ? "" : rateText(detail.rate);
  return (
    <div>
      <p className="record">
        <span className="tax-label">
          <Tx text="PPh 21" />
          <button className={open ? "text-action tax-toggle on" : "text-action tax-toggle"} type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            <Tx text={open ? "Hide calculation" : "View calculation"} />
            <span className="tax-chev" />
          </button>
        </span>
        <strong>{formatIdr(tax.employee)}</strong>
      </p>
      {open ? (
        <div className="tax-box">
          <p className="section-label"><Tx text="PPh 21 calculation" /></p>
          <p className="hint">
            <Tx text="Calculation method" />: {detail.method === "MONTHLY_TER" ? <><Tx text="Monthly TER" /> {detail.category}</> : detail.method === "LAST_TAX_MONTH" ? <Tx text="Last tax month" /> : <Tx text="PPh 21 was not calculated for this payroll." />}
          </p>
          {detail.method !== "NOT_CALCULATED" ? (
            <>
              <table>
                <thead><tr><th><Tx text="Taxable components" /></th><th className="num"><Tx text="Taxable amount" /></th></tr></thead>
                <tbody>
                  {tax.components.map((row) => <tr key={row.name}><td><Tx text={row.name} /></td><td className="num">{formatIdr(row.amount)}</td></tr>)}
                  <tr><td><strong><Tx text="Taxable gross" /></strong></td><td className="num"><strong>{formatIdr(detail.gross)}</strong></td></tr>
                </tbody>
              </table>
              <p className="record"><span><Tx text="PPh 21 rate" /></span><strong>{rates || <Tx text="Pasal 17 progressive" />}</strong></p>
              {detail.method === "MONTHLY_TER" ? (
                <div className="tax-formula">
                  <span>{formatIdr(detail.gross)} × {rates}</span>
                  <strong><Tx text="PPh 21" /> {formatIdr(detail.fullTax)}</strong>
                </div>
              ) : (
                <div className="record-list">
                  <p className="record"><span><Tx text="Position cost" /></span><span>{formatIdr(detail.positionCost)}</span></p>
                  <p className="record"><span><Tx text="Pension contribution" /></span><span>{formatIdr(detail.pension)}</span></p>
                  <p className="record"><span><Tx text="PTKP" /></span><span>{formatIdr(detail.ptkp)}</span></p>
                  <p className="record"><span><Tx text="Taxable income" /></span><span>{formatIdr(detail.taxableIncome)}</span></p>
                  <p className="record"><span><Tx text="Annual tax" /></span><span>{formatIdr(detail.annualTax)}</span></p>
                </div>
              )}
              {detail.alreadyWithheld !== 0 ? <p className="record"><span><Tx text="PPh 21 already withheld" /></span><span>{formatIdr(detail.alreadyWithheld)}</span></p> : null}
              <p className="record"><span><Tx text="Total PPh 21" /></span><strong>{formatIdr(detail.amount)}</strong></p>
              {tax.company !== 0 ? (
                <>
                  <p className="record"><span><Tx text="Borne by the employee" /> ({100 - tax.percent}%)</span><span>{formatIdr(tax.employee)}</span></p>
                  <p className="record"><span><Tx text="Borne by the company" /> ({tax.percent}%)</span><span>{formatIdr(tax.company)}</span></p>
                </>
              ) : null}
            </>
          ) : <p className="record"><span><Tx text="Total PPh 21" /></span><strong>{formatIdr(0)}</strong></p>}
        </div>
      ) : null}
    </div>
  );
}
