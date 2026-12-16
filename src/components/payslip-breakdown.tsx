"use client";

import { Tx } from "@/components/locale";
import { formatIdr } from "@/lib/format";
import { Pph21Detail } from "@/components/pph21-detail";
import type { Pph21View } from "@/lib/domain";

type Line = { name: string; kind: string; amount: number };

export function PayslipBreakdown({ lines, gross, deduction, net, tax }: { lines: Line[]; gross: number; deduction: number; net: number; tax?: Pph21View | null }) {
  const earnings = lines.filter((line) => line.kind === "EARNING" || line.kind === "INCENTIVE");
  const deductions = lines.filter((line) => line.kind === "DEDUCTION");
  const companyTax = lines.find((line) => line.name === "PPh 21 borne by company");
  const employeeTax = deductions.find((line) => line.name === "PPh 21")?.amount ?? 0;
  const listedTax = deductions.find((line) => line.name === "PPh 21");
  const taxForLine = tax && listedTax && listedTax.amount === tax.employee ? tax : null;
  const taxWithoutLine = tax && !listedTax && tax.employee === 0 ? tax : null;
  const employer = lines.filter((line) => line.kind === "INFO" && line.name !== "PPh 21 borne by company");
  return (
    <div>
      <p className="section-label"><Tx text="Earnings detail" /></p>
      <div className="record-list">{earnings.map((line) => <p className="record" key={`e-${line.name}`}><span><Tx text={line.name} /></span><strong>{formatIdr(line.amount)}</strong></p>)}</div>
      <p className="record"><span><Tx text="Total earnings" /></span><strong>{formatIdr(gross)}</strong></p>
      <p className="section-label"><Tx text="Deduction detail" /></p>
      <div className="record-list">
        {deductions.map((line) => line.name === "PPh 21" && taxForLine ? <Pph21Detail key="pph21" tax={taxForLine} /> : (
          <p className="record" key={`d-${line.name}`}>
            <span><Tx text={line.name} /></span>
            <strong>{formatIdr(line.amount)}</strong>
            {line.name === "PPh 21" ? <span className="hint"><Tx text="This PPh 21 amount is the figure stored when the payroll was processed." />{tax !== undefined && !taxForLine ? <> <Tx text="The calculation steps were not stored with this payroll." /></> : null}</span> : null}
          </p>
        ))}
        {taxWithoutLine ? <Pph21Detail tax={taxWithoutLine} /> : null}
      </div>
      <p className="record"><span><Tx text="Total deduction" /></span><strong>{formatIdr(deduction)}</strong></p>
      <p className="payslip-net"><strong><Tx text="Take home pay" /> {formatIdr(net)}</strong></p>
      {companyTax ? (
        <>
          <p className="section-label"><Tx text="PPh 21 sharing" /></p>
          <div className="record-list">
            <p className="record"><span><Tx text="Total PPh 21" /></span><strong>{formatIdr(employeeTax + companyTax.amount)}</strong></p>
            <p className="record"><span><Tx text="Company share" /></span><span>{formatIdr(companyTax.amount)}</span></p>
            <p className="record"><span><Tx text="Employee tax amount" /></span><span>{formatIdr(employeeTax)}</span></p>
          </div>
        </>
      ) : null}
      {employer.length ? (
        <>
          <p className="section-label"><Tx text="Employer contributions" /></p>
          <p className="hint"><Tx text="Employer contributions are not deducted from take home pay." /></p>
          <div className="record-list">{employer.map((line) => <p className="record" key={`i-${line.name}`}><span><Tx text={line.name} /></span><span>{formatIdr(line.amount)}</span></p>)}</div>
        </>
      ) : null}
    </div>
  );
}
