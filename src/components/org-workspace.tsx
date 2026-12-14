"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Tx, TInput } from "@/components/locale";
import { SearchField } from "@/components/search-field";
import { departmentAction, deletePositionLevelAction, positionAction, positionLevelAction } from "@/app/actions";
import { translate } from "@/lib/i18n";

type Department = { id: string; name: string; parentId: string | null; maxOnLeave: number };
type Position = { id: string; name: string; levelId: string; levelName: string; levelActive: boolean };
type Level = { id: string; name: string; rank: number; active: boolean };
type Person = { id: string; fullName: string; managerId: string | null; department: string; position: string };

export function OrgWorkspace({
  tab,
  locale,
  canManage,
  departments,
  positions,
  levels,
  people,
}: {
  tab: "divisions" | "positions" | "levels" | "structure";
  locale: string;
  canManage: boolean;
  departments: Department[];
  positions: Position[];
  levels: Level[];
  people: Person[];
}) {
  const [query, setQuery] = useState("");
  const [levelFilter, setLevelFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [editing, setEditing] = useState<Position | null>(null);
  const [editingLevel, setEditingLevel] = useState<Level | null>(null);
  const [editingDepartment, setEditingDepartment] = useState<Department | null>(null);
  const needle = query.trim().toLowerCase();
  const visibleDepartments = departments.filter((row) => !needle || row.name.toLowerCase().includes(needle));
  const visiblePositions = positions.filter((row) => {
    if (needle && !row.name.toLowerCase().includes(needle)) return false;
    if (levelFilter === "none" && row.levelId) return false;
    if (levelFilter && levelFilter !== "none" && row.levelId !== levelFilter) return false;
    return true;
  });
  const visibleLevels = levels.filter((row) => {
    if (needle && !row.name.toLowerCase().includes(needle)) return false;
    if (statusFilter === "active" && !row.active) return false;
    if (statusFilter === "inactive" && row.active) return false;
    return true;
  });
  const activeLevels = levels.filter((row) => row.active);
  return (
    <div>
      <div className="tabs">
        <Link className={tab === "divisions" ? "active" : ""} href="/organization/manage?tab=divisions"><Tx text="Divisions" /></Link>
        <Link className={tab === "positions" ? "active" : ""} href="/organization/manage?tab=positions"><Tx text="Positions" /></Link>
        <Link className={tab === "levels" ? "active" : ""} href="/organization/manage?tab=levels"><Tx text="Job levels" /></Link>
        <Link className={tab === "structure" ? "active" : ""} href="/organization/manage?tab=structure"><Tx text="Organization structure" /></Link>
      </div>
      <SearchField placeholder="Search" value={query} onChange={setQuery} />
      {tab === "divisions" ? (
        <section className="card">
          <div className="record-list">
            {visibleDepartments.map((row) => {
              const blocked = new Set<string>([row.id]);
              let grew = true;
              while (grew) {
                grew = false;
                for (const item of departments) {
                  if (item.parentId && blocked.has(item.parentId) && !blocked.has(item.id)) {
                    blocked.add(item.id);
                    grew = true;
                  }
                }
              }
              return (
                <div key={row.id}>
                  <div className="record">
                    <div>
                      <strong>{row.name}</strong>
                      <p className="hint">{row.maxOnLeave > 0 ? `${translate(locale, "Max")} ${row.maxOnLeave}` : translate(locale, "No leave cap")}{row.parentId ? ` · ${departments.find((item) => item.id === row.parentId)?.name || ""}` : ""}</p>
                    </div>
                    {canManage ? <button className="btn secondary" type="button" onClick={() => setEditingDepartment(row)}><Tx text="Edit" /></button> : null}
                  </div>
                  {editingDepartment?.id === row.id ? (
                    <form action={departmentAction} className="inset">
                      <p className="section-label"><Tx text="Update department" /></p>
                      <TInput type="hidden" name="id" value={row.id} />
                      <label className="field"><Tx text="Name" /><TInput name="name" required defaultValue={row.name} /></label>
                      <label className="field"><Tx text="Max people on leave at once" /><TInput name="maxOnLeave" type="number" min={0} required defaultValue={row.maxOnLeave} /></label>
                      <p className="hint"><Tx text="Enter 0 when there is no limit on people leaving at the same time." /></p>
                      <label className="field"><Tx text="Parent" /><select name="parentId" defaultValue={row.parentId || ""}><option value="">{translate(locale, "No parent")}</option>{departments.filter((item) => !blocked.has(item.id)).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                      <label className="field"><Tx text="Effective date" /><TInput name="effectiveDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
                      <div className="form-actions"><button className="btn" type="submit"><Tx text="Save change" /></button><button className="btn secondary" type="button" onClick={() => setEditingDepartment(null)}><Tx text="Cancel" /></button></div>
                    </form>
                  ) : null}
                </div>
              );
            })}
          </div>
          {canManage ? (
            <details className="drawer">
              <summary><Tx text="Save department" /></summary>
              <form action={departmentAction} className="inset">
                <label className="field"><Tx text="Name" /><TInput name="name" placeholder="Department name" required /></label>
                <label className="field"><Tx text="Max people on leave at once" /><TInput name="maxOnLeave" type="number" min={0} defaultValue={0} /></label>
                <label className="field"><Tx text="Parent" /><select name="parentId"><option value=""><Tx text="No parent" /></option>{departments.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                <label className="field"><Tx text="Effective date" /><TInput name="effectiveDate" type="date" defaultValue={new Date().toISOString().slice(0, 10)} /></label>
                <button className="btn" type="submit"><Tx text="Save department" /></button>
              </form>
            </details>
          ) : null}
        </section>
      ) : null}
      {tab === "positions" ? (
        <section className="card">
          <div className="toolbar">
            <label className="field"><Tx text="Job level" /><select value={levelFilter} onChange={(event) => setLevelFilter(event.target.value)}><option value="">{translate(locale, "Any level")}</option><option value="none">{translate(locale, "Not set")}</option>{levels.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
            <button className="btn secondary" type="button" onClick={() => { setQuery(""); setLevelFilter(""); }}><Tx text="Clear filter" /></button>
          </div>
          <div className="table-wrap"><table><thead><tr><th><Tx text="Position" /></th><th><Tx text="Job level" /></th>{canManage ? <th><Tx text="Action" /></th> : null}</tr></thead><tbody>
            {visiblePositions.map((row) => <tr key={row.id}><td>{row.name}</td><td>{row.levelName || translate(locale, "Not set")}</td>{canManage ? <td><button className="btn secondary" type="button" onClick={() => setEditing(row)}><Tx text="Edit" /></button></td> : null}</tr>)}
          </tbody></table></div>
          {canManage && editing ? (
            <form action={positionAction} className="inset">
              <p className="section-label"><Tx text="Edit position" /></p>
              <TInput type="hidden" name="id" value={editing.id} />
              <label className="field"><Tx text="Name" /><TInput name="name" required defaultValue={editing.name} /></label>
              <label className="field"><Tx text="Job level" /><select name="levelId" required defaultValue={editing.levelId}><option value="">{translate(locale, "Choose a job level")}</option>{activeLevels.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}{editing.levelId && !editing.levelActive ? <option value={editing.levelId}>{editing.levelName}</option> : null}</select></label>
              <div className="form-actions"><button className="btn" type="submit"><Tx text="Save change" /></button><button className="btn secondary" type="button" onClick={() => setEditing(null)}><Tx text="Cancel" /></button></div>
            </form>
          ) : null}
          {canManage ? (
            <details className="drawer">
              <summary><Tx text="Add position" /></summary>
              <form action={positionAction} className="inset">
                <label className="field"><Tx text="Name" /><TInput name="name" placeholder="Position name" required /></label>
                <label className="field"><Tx text="Job level" /><select name="levelId" required><option value="">{translate(locale, "Choose a job level")}</option>{activeLevels.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                <button className="btn" type="submit"><Tx text="Add position" /></button>
              </form>
            </details>
          ) : null}
        </section>
      ) : null}
      {tab === "levels" ? (
        <section className="card">
          <div className="toolbar">
            <label className="field"><Tx text="Status" /><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">{translate(locale, "Any status")}</option><option value="active">{translate(locale, "Active")}</option><option value="inactive">{translate(locale, "Inactive")}</option></select></label>
            <button className="btn secondary" type="button" onClick={() => { setQuery(""); setStatusFilter(""); }}><Tx text="Clear filter" /></button>
          </div>
          <p className="section-label"><Tx text="Job level list" /></p>
          <div className="table-wrap"><table><thead><tr><th><Tx text="Job level" /></th><th className="num"><Tx text="Rank" /></th><th><Tx text="Status" /></th>{canManage ? <th><Tx text="Action" /></th> : null}</tr></thead><tbody>
            {visibleLevels.map((row) => <tr key={row.id}><td>{row.name}</td><td className="num">{row.rank}</td><td><Tx text={row.active ? "Active" : "Inactive"} /></td>{canManage ? <td><button className="btn secondary" type="button" onClick={() => setEditingLevel(row)}><Tx text="Edit" /></button><form action={deletePositionLevelAction}><TInput type="hidden" name="id" value={row.id} /><button className="text-action" type="submit"><Tx text="Delete" /></button></form></td> : null}</tr>)}
          </tbody></table></div>
          {canManage ? (
            <form action={positionLevelAction} className="inset">
              <p className="section-label"><Tx text={editingLevel ? "Edit job level" : "Add job level"} /></p>
              {editingLevel ? <TInput type="hidden" name="id" value={editingLevel.id} /> : null}
              <label className="field"><Tx text="Job level name" /><TInput name="name" required defaultValue={editingLevel?.name || ""} key={editingLevel?.id || "new"} /></label>
              <label className="field"><Tx text="Level rank" /><TInput name="rank" type="number" min={1} required defaultValue={editingLevel?.rank || ""} key={`${editingLevel?.id || "new"}-rank`} /></label>
              <label className="field"><Tx text="Status" /><select name="active" defaultValue={editingLevel && !editingLevel.active ? "no" : "yes"} key={`${editingLevel?.id || "new"}-status`}><option value="yes">{translate(locale, "Active")}</option><option value="no">{translate(locale, "Inactive")}</option></select></label>
              <div className="form-actions"><button className="btn" type="submit"><Tx text={editingLevel ? "Save change" : "Add job level"} /></button>{editingLevel ? <button className="btn secondary" type="button" onClick={() => setEditingLevel(null)}><Tx text="Cancel" /></button> : null}</div>
            </form>
          ) : null}
        </section>
      ) : null}
      {tab === "structure" ? <OrgChart people={people} query={needle} /> : null}
    </div>
  );
}

function OrgChart({ people, query }: { people: Person[]; query: string }) {
  const ids = useMemo(() => new Set(people.map((person) => person.id)), [people]);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const visible = useMemo(() => {
    if (!query) return new Set(people.map((person) => person.id));
    const keep = new Set<string>();
    const byId = new Map(people.map((person) => [person.id, person]));
    for (const person of people) {
      if (!person.fullName.toLowerCase().includes(query)) continue;
      let current: Person | undefined = person;
      while (current && !keep.has(current.id)) {
        keep.add(current.id);
        current = current.managerId ? byId.get(current.managerId) : undefined;
      }
    }
    return keep;
  }, [people, query]);
  const roots = people.filter((person) => visible.has(person.id) && (!person.managerId || !ids.has(person.managerId)));
  return (
    <section className="card org-chart">
      {roots.map((person) => <OrgNode key={person.id} person={person} people={people} visible={visible} collapsed={collapsed} toggle={(id) => setCollapsed((current) => ({ ...current, [id]: !current[id] }))} />)}
    </section>
  );
}

function OrgNode({
  person,
  people,
  visible,
  collapsed,
  toggle,
}: {
  person: Person;
  people: Person[];
  visible: Set<string>;
  collapsed: Record<string, boolean>;
  toggle: (id: string) => void;
}) {
  const children = people.filter((item) => item.managerId === person.id && visible.has(item.id));
  const open = !collapsed[person.id];
  return (
    <div className="org-node">
      <button type="button" className="org-card" onClick={() => children.length && toggle(person.id)}>
        <strong>{person.fullName}</strong>
        <span>{[person.position, person.department].filter(Boolean).join(" · ") || "—"}</span>
        {person.managerId ? null : <em><Tx text="No direct supervisor" /></em>}
        {children.length ? <small>{open ? "–" : "+"} {children.length}</small> : null}
      </button>
      {open && children.length ? <div className="org-children">{children.map((child) => <OrgNode key={child.id} person={child} people={people} visible={visible} collapsed={collapsed} toggle={toggle} />)}</div> : null}
    </div>
  );
}
