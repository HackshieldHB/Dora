"use client";

import Link from "next/link";
import { useState } from "react";
import { overtimeReviewAction } from "@/app/actions";
import { Tx, TInput } from "@/components/locale";
import { OvertimeBasis } from "@/components/overtime-basis";
import { Status } from "@/components/ui";
import { formatIdr } from "@/lib/format";
import { translate } from "@/lib/i18n";

export type OvertimeRow = {
  id: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  submittedOn: string;
  workDate: string;
  startTime: string;
  endTime: string;
  requestedMinutes: number;
  validMinutes: number;
  status: string;
  compensationStatus: string;
  amount: number | null;
  reason: string;
  clockIn: string;
  clockOut: string;
  approver: string;
  decisionNote: string;
  decidedOn: string;
  history: string[];
  payrollNote: string;
  dayKind: string;
  appliedRate: number;
  rateDetail: string;
  reviewNote: string;
  canReview: boolean;
};

const PAGE_SIZE = 20;

export function OvertimeBoard({ locale, rows, query }: {
  locale: string;
  rows: OvertimeRow[];
  query: { q?: string; dateKind?: string; from?: string; to?: string; calc?: string; tab?: string; page?: string };
}) {
  const [openId, setOpenId] = useState("");
  const [detailTab, setDetailTab] = useState<"request" | "approval" | "calculation">("request");
  const tab = query.tab || "ALL";
  const dateKind = query.dateKind === "submitted" ? "submitted" : "work";
  const needle = (query.q || "").trim().toLowerCase();
  const scoped = rows.filter((row) => {
    if (needle && !`${row.employeeName} ${row.employeeCode}`.toLowerCase().includes(needle)) return false;
    const date = dateKind === "submitted" ? row.submittedOn : row.workDate;
    if (query.from && date < query.from) return false;
    if (query.to && date > query.to) return false;
    if (query.calc === "REVIEWED" && row.compensationStatus !== "REVIEWED") return false;
    if (query.calc === "OPEN" && (row.compensationStatus === "REVIEWED" || row.status === "REJECTED" || row.status === "CANCELLED")) return false;
    if (query.calc === "SKIPPED" && row.status !== "REJECTED" && row.status !== "CANCELLED") return false;
    return true;
  });
  const counts = {
    ALL: scoped.length,
    PENDING: scoped.filter((row) => row.status === "PENDING").length,
    APPROVED: scoped.filter((row) => row.status === "APPROVED").length,
    REJECTED: scoped.filter((row) => row.status === "REJECTED").length,
    RETURNED: scoped.filter((row) => row.status === "RETURNED").length,
  };
  const visible = tab === "ALL" ? scoped : scoped.filter((row) => row.status === tab);
  const page = Math.max(1, Number(query.page) || 1);
  const pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const slice = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const approvedMinutes = scoped.filter((row) => row.status === "APPROVED" && row.validMinutes > 0).reduce((sum, row) => sum + row.validMinutes, 0);
  const reviewedAmount = scoped.filter((row) => row.amount != null).reduce((sum, row) => sum + (row.amount || 0), 0);
  const open = slice.find((row) => row.id === openId) || null;
  const href = (next: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const merged = { q: query.q, dateKind: query.dateKind, from: query.from, to: query.to, calc: query.calc, tab: query.tab, page: query.page, ...next };
    for (const [key, value] of Object.entries(merged)) if (value) params.set(key, value);
    const text = params.toString();
    return text ? `/overtime/requests?${text}` : "/overtime/requests";
  };
  return (
    <div>
      <div className="kpi-grid">
        <Summary label="Total requests" value={String(counts.ALL)} tone="teal" />
        <Summary label="Pending approval" value={String(counts.PENDING)} tone="amber" />
        <Summary label="Approved" value={String(counts.APPROVED)} tone="lime" />
        <Summary label="Total overtime duration" value={durationLabel(approvedMinutes, locale)} tone="blue" />
        <Summary label="Total overtime amount" value={formatIdr(reviewedAmount)} tone="teal" />
      </div>
      <form className="card toolbar" method="get" action="/overtime/requests">
        {tab !== "ALL" ? <input type="hidden" name="tab" value={tab} /> : null}
        <label className="field"><Tx text="Search employee" /><TInput name="q" placeholder="Employee name or ID" defaultValue={query.q || ""} /></label>
        <label className="field"><Tx text="Filter by date" /><select name="dateKind" defaultValue={dateKind}><option value="work">{translate(locale, "Overtime date")}</option><option value="submitted">{translate(locale, "Submission date")}</option></select></label>
        <label className="field"><Tx text="Start date" /><TInput name="from" type="date" defaultValue={query.from || ""} /></label>
        <label className="field"><Tx text="End date" /><TInput name="to" type="date" defaultValue={query.to || ""} /></label>
        <label className="field"><Tx text="Calculation status" /><select name="calc" defaultValue={query.calc || ""}><option value="">{translate(locale, "Any calculation status")}</option><option value="REVIEWED">{translate(locale, "Reviewed")}</option><option value="OPEN">{translate(locale, "Not calculated yet")}</option><option value="SKIPPED">{translate(locale, "Not processed")}</option></select></label>
        <div className="toolbar-actions"><button className="btn" type="submit"><Tx text="Apply" /></button><Link className="btn secondary" href="/overtime/requests"><Tx text="Clear filter" /></Link></div>
      </form>
      <div className="tabs">
        {(["ALL", "PENDING", "APPROVED", "REJECTED", "RETURNED"] as const).map((item) => (
          <Link key={item} className={tab === item ? "active" : ""} href={href({ tab: item === "ALL" ? undefined : item, page: undefined })}>{translate(locale, item === "ALL" ? "All" : item === "PENDING" ? "Pending approval" : item === "APPROVED" ? "Approved" : item === "REJECTED" ? "Rejected" : "Returned for revision")} ({counts[item]})</Link>
        ))}
      </div>
      <div className="card table-wrap">
        <p className="hint">{visible.length} <Tx text="rows" /></p>
        {slice.length === 0 ? <p className="empty"><Tx text="No overtime rows." /></p> : (
          <table>
            <thead><tr><th><Tx text="Employee" /></th><th><Tx text="Submission date" /></th><th><Tx text="Overtime date" /></th><th><Tx text="Overtime hours" /></th><th><Tx text="Requested duration" /></th><th><Tx text="Actual duration" /></th><th><Tx text="Submission status" /></th><th><Tx text="Calculation status" /></th><th className="num"><Tx text="Overtime amount" /></th><th><Tx text="Action" /></th></tr></thead>
            <tbody>
              {slice.map((row) => (
                <tr key={row.id}>
                  <td>{row.employeeName}</td>
                  <td>{row.submittedOn}</td>
                  <td>{row.workDate}</td>
                  <td>{row.startTime}–{row.endTime}</td>
                  <td>{durationLabel(row.requestedMinutes, locale)}</td>
                  <td>{row.validMinutes > 0 ? durationLabel(row.validMinutes, locale) : "—"}</td>
                  <td><Status value={row.status} label={row.status === "RETURNED" ? "Returned for revision" : undefined} /></td>
                  <td><Tx text={calcLabel(row)} /></td>
                  <td className="num">{row.amount == null ? "—" : formatIdr(row.amount)}</td>
                  <td><button className="btn secondary" type="button" onClick={() => { setOpenId(row.id); setDetailTab("request"); }}><Tx text="View detail" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {pages > 1 ? <p className="hint"><Link href={href({ page: String(Math.max(1, current - 1)) })}><Tx text="Previous" /></Link> {current} / {pages} <Link href={href({ page: String(Math.min(pages, current + 1)) })}><Tx text="Next" /></Link></p> : null}
      </div>
      {open ? (
        <section className="card">
          <div className="record"><strong><Tx text="Overtime request detail" /></strong><button className="btn secondary" type="button" onClick={() => setOpenId("")}><Tx text="Close" /></button></div>
          <p className="hint">{open.employeeName} · {open.workDate}</p>
          <div className="tabs">
            <button className={detailTab === "request" ? "active" : ""} type="button" onClick={() => setDetailTab("request")}><Tx text="Request" /></button>
            <button className={detailTab === "approval" ? "active" : ""} type="button" onClick={() => setDetailTab("approval")}><Tx text="Approval" /></button>
            <button className={detailTab === "calculation" ? "active" : ""} type="button" onClick={() => setDetailTab("calculation")}><Tx text="Calculation" /></button>
          </div>
          {detailTab === "request" ? (
            <dl className="facts">
              <div><dt><Tx text="Employee" /></dt><dd>{open.employeeCode} · {open.employeeName}</dd></div>
              <div><dt><Tx text="Department" /></dt><dd>{open.department || "—"}</dd></div>
              <div><dt><Tx text="Submission date" /></dt><dd>{open.submittedOn}</dd></div>
              <div><dt><Tx text="Overtime date" /></dt><dd>{open.workDate}</dd></div>
              <div><dt><Tx text="Overtime hours" /></dt><dd>{open.startTime}–{open.endTime}</dd></div>
              <div><dt><Tx text="Requested duration" /></dt><dd>{durationLabel(open.requestedMinutes, locale)}</dd></div>
              <div><dt><Tx text="Validated actual duration" /></dt><dd>{open.validMinutes > 0 ? durationLabel(open.validMinutes, locale) : "—"}</dd></div>
              <div><dt><Tx text="Reason" /></dt><dd>{open.reason || "—"}</dd></div>
              <div><dt><Tx text="In" /></dt><dd>{open.clockIn || "—"}</dd></div>
              <div><dt><Tx text="Out" /></dt><dd>{open.clockOut || "—"}</dd></div>
            </dl>
          ) : null}
          {detailTab === "approval" ? (
            <div>
              <p><Status value={open.status} label={open.status === "RETURNED" ? "Returned for revision" : undefined} /></p>
              <p className="hint"><Tx text="Approver" />: {open.approver || "—"}{open.decidedOn ? ` · ${open.decidedOn}` : ""}</p>
              {open.decisionNote ? <p>{open.decisionNote}</p> : null}
              {open.history.length === 0 ? <p className="hint"><Tx text="No approval history yet." /></p> : <ul>{open.history.map((line) => <li key={line}>{line}</li>)}</ul>}
            </div>
          ) : null}
          {detailTab === "calculation" ? (
            <div>
              <p><Tx text={calcLabel(open)} /></p>
              <OvertimeBasis rateDetail={open.rateDetail} dayKind={open.dayKind} appliedRate={open.appliedRate} />
              <p><Tx text="Counted duration" />: {open.validMinutes > 0 ? durationLabel(open.validMinutes, locale) : "—"}</p>
              <p><Tx text="Overtime amount" />: {open.amount == null ? "—" : formatIdr(open.amount)}</p>
              <p className="hint">{open.payrollNote}</p>
              {open.reviewNote ? <p>{open.reviewNote}</p> : null}
              <p className="hint"><Tx text="Payroll still calculates reviewed overtime when the payroll is processed. This review does not have to be saved first." /></p>
              {open.canReview ? (
                <form action={overtimeReviewAction} className="stack-form">
                  <TInput type="hidden" name="id" value={open.id} />
                  <label className="field"><Tx text="Review note" /><TInput name="note" /></label>
                  <button className="btn" type="submit"><Tx text="Mark compensation reviewed" /></button>
                </form>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className={`kpi tone-${tone}`}>
      <div>
        <p className="kpi-label"><Tx text={label} /></p>
        <div className="kpi-value">{value}</div>
      </div>
    </div>
  );
}

function calcLabel(row: OvertimeRow) {
  if (row.status === "REJECTED" || row.status === "CANCELLED") return "Not processed";
  if (row.compensationStatus === "REVIEWED") return "Reviewed";
  return "Not calculated yet";
}

function durationLabel(minutes: number, locale: string) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return locale === "id" ? `${hours}j ${rest}m` : `${hours}h ${rest}m`;
}
