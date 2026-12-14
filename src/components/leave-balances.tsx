"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { Tx } from "@/components/locale";
import { Avatar, Status } from "@/components/ui";
import { translate } from "@/lib/i18n";
import { todayJakarta } from "@/lib/format";
import type { LeaveLine, LeavePerson } from "@/server/leave-balance";

const PAGE_SIZE = 20;

function formatDays(value: number, locale: string) {
  const rounded = Math.round(value * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : String(rounded);
  return locale === "id" ? text.replace(".", ",") : text;
}

function amount(value: number | null, locale: string) {
  return value == null ? "—" : formatDays(value, locale);
}

function CardIcon({ name }: { name: "users" | "calendar" | "check" | "clock" }) {
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const path = name === "users"
    ? "M16 19v-1a3 3 0 0 0-3-3H7a3 3 0 0 0-3 3v1M10 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M20 19v-1a3 3 0 0 0-2.2-2.9"
    : name === "check"
      ? "M8 12l3 3 5-6M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18"
      : name === "clock"
        ? "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18"
        : "M7 3h10v18l-2-1.5L13 21l-2-1.5L9 21l-2-1.5L5 21V5a2 2 0 0 1 2-2z";
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path {...common} d={path} /></svg>;
}

const STATUS_LABEL = {
  entitled: "Has leave entitlement",
  ineligible: "No leave entitlement yet",
  rules: "According to the rules",
  open: "No fixed quota",
} as const;

const STATUS_TONE = { entitled: "APPROVED", ineligible: "PENDING", rules: "LEAVE", open: "CANCELLED" } as const;

export function LeaveBalances({ locale, people, departments, types, query }: {
  locale: string;
  people: LeavePerson[];
  departments: { id: string; name: string }[];
  types: { id: string; name: string }[];
  query: { q?: string; departmentId?: string; type?: string; year?: string; entitlement?: string; page?: string };
}) {
  const text = (value: string) => translate(locale, value);
  const [open, setOpen] = useState<string[]>([]);
  const today = todayJakarta();
  const currentYear = Number(today.slice(0, 4));
  const year = Number(query.year);
  const selectedYear = Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : currentYear;
  const annual = types.find((type) => type.name === "Annual leave");
  const selectedType = query.type === "all" ? "all" : types.some((type) => type.id === query.type) ? query.type || "" : annual?.id || types[0]?.id || "";
  const selectedName = selectedType === "all" ? "" : types.find((type) => type.id === selectedType)?.name || "";
  const needle = (query.q || "").trim().toLowerCase();
  const filtered = people.filter((person) => {
    if (needle && !`${person.employeeName} ${person.employeeCode}`.toLowerCase().includes(needle)) return false;
    if (query.departmentId && person.departmentId !== query.departmentId) return false;
    const line = selectedType === "all" ? null : person.lines.find((item) => item.leaveTypeId === selectedType);
    if (query.entitlement && selectedType !== "all" && line?.status !== query.entitlement) return false;
    if (query.entitlement && selectedType === "all" && !person.lines.some((item) => item.status === query.entitlement)) return false;
    return true;
  });
  const summaryLine = (person: LeavePerson) => selectedType === "all" ? null : person.lines.find((item) => item.leaveTypeId === selectedType) || null;
  const periodic = people[0]?.lines.find((item) => item.leaveTypeId === selectedType)?.kind === "periodic";
  const quota = filtered.reduce((sum, person) => sum + (summaryLine(person)?.quota || 0), 0);
  const used = filtered.reduce((sum, person) => sum + (summaryLine(person)?.used || 0), 0);
  const remaining = filtered.reduce((sum, person) => sum + (summaryLine(person)?.remaining || 0), 0);
  const unitName = filtered.some((person) => summaryLine(person)?.unit === "calendar") ? "calendar days" : "days";
  const withUnit = (value: number) => `${formatDays(value, locale)} ${text(unitName)}`;
  const cards = [
    ["Total employees", String(filtered.length), "users"],
    ["Quota given", periodic ? withUnit(quota) : "—", "calendar"],
    ["Total leave used", selectedType === "all" ? "—" : withUnit(used), "check"],
    ["Total leave remaining", periodic ? withUnit(remaining) : "—", "clock"],
  ] as const;
  const years = [currentYear - 1, currentYear, currentYear + 1];
  if (!years.includes(selectedYear)) years.push(selectedYear);
  years.sort((a, b) => b - a);
  const page = Math.max(1, Number(query.page) || 1);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const slice = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const href = (nextPage: number) => {
    const params = new URLSearchParams();
    if (query.q) params.set("q", query.q);
    if (query.departmentId) params.set("departmentId", query.departmentId);
    if (selectedType) params.set("type", selectedType);
    if (query.year) params.set("year", query.year);
    if (query.entitlement) params.set("entitlement", query.entitlement);
    if (nextPage > 1) params.set("page", String(nextPage));
    const queryText = params.toString();
    return queryText ? `/leave/balances?${queryText}` : "/leave/balances";
  };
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
      <form className="card stack-form" action="/leave/balances" style={{ marginTop: 12 }}>
        <label className="field"><Tx text="Search employee" /><input name="q" defaultValue={query.q || ""} placeholder={text("Employee name or ID")} /></label>
        <div className="form-grid">
          <label className="field"><Tx text="Division" /><select name="departmentId" defaultValue={query.departmentId || ""}><option value="">{text("All divisions")}</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
          <label className="field"><Tx text="Leave type" /><select name="type" defaultValue={selectedType}><option value="all">{text("All leave types")}</option>{types.map((type) => <option key={type.id} value={type.id}>{text(type.name)}</option>)}</select></label>
          <label className="field"><Tx text="Year" /><select name="year" defaultValue={String(selectedYear)}>{years.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label className="field"><Tx text="Entitlement status" /><select name="entitlement" defaultValue={query.entitlement || ""}><option value="">{text("Any entitlement status")}</option><option value="entitled">{text("Has leave entitlement")}</option><option value="rules">{text("According to the rules")}</option><option value="open">{text("No fixed quota")}</option><option value="ineligible">{text("No leave entitlement yet")}</option><option value="na">{text("Not applicable")}</option></select></label>
        </div>
        <div className="form-actions" style={{ justifyContent: "flex-end" }}><button className="btn" type="submit"><Tx text="Apply" /></button><Link className="btn secondary" href="/leave/balances"><Tx text="Clear filter" /></Link></div>
      </form>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="page-head" style={{ marginBottom: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}><Tx text="Leave balance list" /></h2>
            <p className="hint" style={{ margin: 0 }}>{selectedName ? <><Tx text={selectedName} /> · {selectedYear}</> : selectedYear}</p>
          </div>
          <p className="hint" style={{ margin: 0 }}>{filtered.length} {text("employees")}</p>
        </div>
        {slice.length === 0 ? <p className="empty"><Tx text="No leave balances in this scope." /></p> : (
          <div className="table-wrap"><table><thead><tr><th><Tx text="Employee" /></th><th className="num"><Tx text="Quota" /></th><th className="num"><Tx text="Used" /></th><th className="num"><Tx text="Remaining" /></th><th><Tx text="Detail" /></th></tr></thead><tbody>
            {slice.map((person) => {
              const line = summaryLine(person);
              const shown = open.includes(person.employeeId);
              return (
                <Fragment key={person.employeeId}>
                  <tr>
                    <td>
                      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                        <Avatar name={person.employeeName} small />
                        <div><strong>{person.employeeName}</strong><div className="hint">{person.department || "—"}</div>{person.position ? <div className="hint">{person.position}</div> : null}</div>
                      </div>
                    </td>
                    <td className="num">{line ? amount(line.quota, locale) : "—"}</td>
                    <td className="num">{line ? amount(line.used, locale) : "—"}</td>
                    <td className="num">{line ? amount(line.remaining, locale) : "—"}</td>
                    <td><button className="btn secondary" type="button" onClick={() => setOpen((current) => shown ? current.filter((id) => id !== person.employeeId) : [...current, person.employeeId])}><Tx text={shown ? "Close" : "Detail"} /> {shown ? "▴" : "▾"}</button></td>
                  </tr>
                  {shown ? (
                    <tr key={`${person.employeeId}-detail`}>
                      <td colSpan={5}>
                        <div className="inset">
                          <strong><Tx text="Leave balance detail" /> – {person.employeeName}</strong>
                          <p className="hint">{person.employeeCode} · {selectedYear}</p>
                          <table><thead><tr><th><Tx text="Leave type" /></th><th className="num"><Tx text="Quota" /></th><th className="num"><Tx text="Used" /></th><th className="num"><Tx text="Remaining" /></th><th><Tx text="Entitlement status" /></th></tr></thead><tbody>
                            {person.lines.map((item) => <DetailRow key={item.leaveTypeId} item={item} locale={locale} />)}
                          </tbody></table>
                        </div>
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody></table></div>
        )}
        <p className="hint">{text("Showing")} {filtered.length} {text("employees")} · {text("Page")} {current}{pages > 1 ? <> · <Link href={href(Math.max(1, current - 1))}><Tx text="Previous" /></Link> · <Link href={href(Math.min(pages, current + 1))}><Tx text="Next" /></Link></> : null}</p>
      </div>
    </div>
  );
}

function DetailRow({ item, locale }: { item: LeaveLine; locale: string }) {
  return (
    <tr>
      <td><Tx text={item.leaveTypeName} />{item.unit === "calendar" ? <div className="hint"><Tx text="calendar days" /></div> : null}</td>
      <td className="num">{amount(item.quota, locale)}</td>
      <td className="num">{item.status === "open" || item.quota != null ? amount(item.used, locale) : "—"}</td>
      <td className="num">{amount(item.remaining, locale)}</td>
      <td><Status value={STATUS_TONE[item.status]} label={STATUS_LABEL[item.status]} /></td>
    </tr>
  );
}
