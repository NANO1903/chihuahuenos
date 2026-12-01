"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { ApiError, read, write } from "../lib/api";
import type { Staff } from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import {
  allPages,
  Confirm,
  Empty,
  Feedback,
  Field,
  Form,
  formValue,
  Heading,
  Loading,
  Password,
  Status,
  Table,
  useResource,
  useWork,
} from "./ui";

function Roles({
  current,
  name = "role",
  onChange,
}: {
  current?: Staff["role"];
  name?: string;
  onChange?: (role: Staff["role"]) => void;
}) {
  return (
    <label>
      {copy.people.role}
      <select
        name={name}
        defaultValue={current ?? "Employee"}
        onChange={(event) =>
          onChange?.(event.currentTarget.value as Staff["role"])
        }
      >
        <option value="Employee">{label("Employee")}</option>
        <option value="Admin">{label("Admin")}</option>
      </select>
    </label>
  );
}
export function People() {
  const router = useRouter(),
    work = useWork();
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const [duplicate, setDuplicate] = useState<string>();
  const [adding, setAdding] = useState(false);
  const list = useResource(
    useCallback(() => allPages<Staff>("/admin/staff", filters), [filters]),
    true,
  );
  async function create(data: FormData) {
    setDuplicate(undefined);
    try {
      const result = await write<Staff>("/admin/staff", "POST", {
        fullName: formValue(data, "fullName"),
        email: formValue(data, "email"),
        role: formValue(data, "role"),
      });
      router.push("/operacion/personal/" + result.data.id);
    } catch (error) {
      if (
        error instanceof ApiError &&
        typeof error.details?.staffId === "string"
      )
        setDuplicate(error.details.staffId);
      throw error;
    }
  }
  return (
    <>
      <Heading title={copy.staff} description={copy.people.intro}>
        <button
          type="button"
          className="primary"
          onClick={() => setAdding(!adding)}
        >
          {adding ? copy.cancel : copy.people.newStaff}
        </button>
      </Heading>
      <Feedback error={work.error ?? list.error} retry={list.refresh} />
      {duplicate && (
        <Link href={"/operacion/personal/" + duplicate}>
          {copy.people.duplicate}
        </Link>
      )}
      {adding && (
        <section className="panel content-section">
          <h2>{copy.people.newStaff}</h2>
          <Form onSubmit={(data) => void work.run(() => create(data))}>
            <Field name="fullName" title={copy.auth.name} />
            <Field name="email" title={copy.auth.email} type="email" />
            <Roles />
            <button className="primary" type="submit" disabled={work.busy}>
              {copy.people.newStaff}
            </button>
          </Form>
        </section>
      )}
      <div className="panel content-section" role="search">
        <Form
          onSubmit={(data) =>
            setFilters({
              search: formValue(data, "search").trim(),
              role: formValue(data, "role"),
              status: formValue(data, "status"),
            })
          }
          className="inline-form"
        >
          <Field
            name="search"
            title={copy.people.search}
            type="search"
            value={filters.search}
            required={false}
          />
          <label>
            {copy.people.role}
            <select name="role" defaultValue={filters.role}>
              <option value="">{copy.all}</option>
              {(["Employee", "Admin"] as const).map((role) => (
                <option key={role} value={role}>
                  {label(role)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {copy.ops.status}
            <select name="status" defaultValue={filters.status}>
              <option value="">{copy.all}</option>
              {(["active", "pending_activation", "removed"] as const).map(
                (status) => (
                  <option key={status} value={status}>
                    {label(status)}
                  </option>
                ),
              )}
            </select>
          </label>
          <button type="submit">{copy.search}</button>
        </Form>
      </div>
      <section className="content-section">
        {list.loading && <Loading />}
        {list.value && !list.value.items.length && <Empty />}
        {list.value?.items.length ? (
          <Table
            caption={copy.staff}
            headers={[copy.people.name, copy.people.role, copy.ops.status, ""]}
          >
            {list.value.items.map((member) => (
              <tr key={member.id}>
                <th scope="row">
                  {member.fullName}
                  <small>{member.contactEmail}</small>
                </th>
                <td>{label(member.role)}</td>
                <td>
                  <Status value={member.status} />
                  {member.editing && <small>{copy.people.editing}</small>}
                </td>
                <td>
                  <Link href={"/operacion/personal/" + member.id}>
                    {copy.people.viewProfile}
                    <span className="sr-only">{" de " + member.fullName}</span>
                  </Link>
                </td>
              </tr>
            ))}
          </Table>
        ) : null}
      </section>
    </>
  );
}
export function StaffProfile({ id }: { id: string }) {
  const member = useResource(
      useCallback(() => read<Staff>(`/admin/staff/${id}`), [id]),
      true,
    ),
    work = useWork();
  const [edit, setEdit] = useState<Staff>(),
    [role, setRole] = useState<Staff["role"]>(),
    [activate, setActivate] = useState(false);
  const [confirmation, setConfirmation] = useState<"role" | "remove">();
  const current = member.value?.data;
  async function update<T>(path: `/${string}`, method: string, body?: unknown) {
    try {
      return await write<T>(path, method, body);
    } catch (error) {
      const latest = await member.refresh();
      if (
        error instanceof ApiError &&
        ["CLAIM_LOST", "STAFF_EDIT_CLAIMED", "STALE_REVISION"].includes(
          error.code,
        )
      ) {
        setEdit(latest?.data.claimId ? latest.data : undefined);
        setRole(latest?.data.role);
      }
      throw error;
    }
  }
  async function claim() {
    const result = await update<Staff>(`/admin/staff/${id}/edit-claim`, "POST");
    member.setValue(result);
    setEdit(result.data);
    setRole(result.data.role);
  }
  async function release() {
    if (!edit?.claimId) return;
    await update(`/admin/staff/${id}/edit-claim/${edit.claimId}`, "DELETE");
    setEdit(undefined);
    await member.refresh();
  }
  async function save(data: FormData) {
    if (!edit?.claimId) return;
    const fullName = formValue(data, "fullName").trim(),
      contactEmail = formValue(data, "contactEmail").trim();
    if (fullName === edit.fullName && contactEmail === edit.contactEmail)
      return release();
    member.setValue(
      await update<Staff>(`/admin/staff/${id}`, "PATCH", {
        claimId: edit.claimId,
        revision: edit.revision,
        fullName,
        contactEmail,
      }),
    );
    setEdit(undefined);
    work.setNotice(copy.done);
  }
  async function alter(operation: "role" | "remove") {
    if (!edit?.claimId) return;
    member.setValue(
      await update<Staff>(`/admin/staff/${id}/${operation}`, "POST", {
        claimId: edit.claimId,
        revision: edit.revision,
        ...(operation === "role" ? { role } : {}),
      }),
    );
    setEdit(undefined);
    work.setNotice(copy.done);
  }
  async function assign(data: FormData) {
    const temporaryPassword = formValue(data, "temporaryPassword");
    if (
      temporaryPassword.length < 12 ||
      new TextEncoder().encode(temporaryPassword).length > 72
    )
      throw new Error(copy.auth.passwordHint);
    member.setValue(
      await update<Staff>(`/admin/staff/${id}/activate`, "POST", {
        temporaryPassword,
      }),
    );
    setActivate(false);
    setEdit(undefined);
    work.setNotice(copy.done);
  }
  return (
    <>
      <Heading title={current?.fullName ?? copy.people.profile} />
      <Feedback
        error={work.error ?? member.error}
        notice={work.notice}
        retry={member.refresh}
      />
      {member.loading && <Loading />}
      {current && (
        <section className="panel">
          <div className="inline-heading">
            <div>
              <p>{current.contactEmail}</p>
              <strong>{label(current.role)}</strong>
            </div>
            <Status value={current.status} />
          </div>
          {current.editing && <p className="muted">{copy.people.editing}</p>}
          <div className="actions">
            {current.status !== "removed" && !edit && (
              <button
                type="button"
                className="primary"
                disabled={work.busy}
                onClick={() => void work.run(claim)}
              >
                {copy.people.edit}
              </button>
            )}
            {current.status !== "removed" && !edit && (
              <button
                type="button"
                disabled={work.busy}
                onClick={() => setActivate(!activate)}
              >
                {activate ? copy.cancel : copy.people.activate}
              </button>
            )}
          </div>
        </section>
      )}
      {activate && current && (
        <section className="panel content-section">
          <h2>{copy.people.activate}</h2>
          <p>{copy.people.activateNote}</p>
          <Form onSubmit={(data) => void work.run(() => assign(data))}>
            <Password
              name="temporaryPassword"
              title={copy.auth.temporaryPassword}
              isNew
            />
            <button type="submit" className="primary" disabled={work.busy}>
              {copy.people.activate}
            </button>
          </Form>
        </section>
      )}
      {edit && (
        <section className="panel content-section">
          <h2>{copy.people.editing}</h2>
          <Form
            key={edit.revision}
            onSubmit={(data) => void work.run(() => save(data))}
          >
            <Field
              name="fullName"
              title={copy.auth.name}
              value={edit.fullName}
            />
            <Field
              name="contactEmail"
              title={copy.people.contact}
              type="email"
              value={edit.contactEmail}
            />
            <div className="actions">
              <button type="submit" className="primary" disabled={work.busy}>
                {copy.save}
              </button>
              <button
                type="button"
                disabled={work.busy}
                onClick={() => void work.run(release)}
              >
                {copy.people.cancelEdit}
              </button>
            </div>
          </Form>
          <div className="divider"></div>
          <div className="inline-form">
            <Roles key={edit.revision} current={edit.role} onChange={setRole} />
            <button
              type="button"
              disabled={work.busy || !role || role === edit.role}
              onClick={() => setConfirmation("role")}
            >
              {copy.people.changeRole}
            </button>
            <button
              className="danger"
              type="button"
              disabled={work.busy}
              onClick={() => setConfirmation("remove")}
            >
              {copy.people.remove}
            </button>
          </div>
        </section>
      )}
      {confirmation && edit && (
        <Confirm
          title={copy.people[confirmation === "role" ? "changeRole" : "remove"]}
          body={
            <>
              <p>{edit.fullName}</p>
              <p>
                {copy.people.current} · {label(edit.role)}
              </p>
              {confirmation === "role" ? (
                <>
                  <p>
                    {copy.people.next} · {label(role ?? edit.role)}
                  </p>
                  <p>{copy.people.changeNote}</p>
                </>
              ) : (
                <>
                  <p>
                    {copy.people.effects} ·{" "}
                    {current?.unfinishedReviewCount ??
                      edit.unfinishedReviewCount}
                  </p>
                  <p>{copy.people.removeNote}</p>
                </>
              )}
            </>
          }
          action={copy.confirm}
          onClose={() => setConfirmation(undefined)}
          onConfirm={() => void work.run(() => alter(confirmation))}
        />
      )}
    </>
  );
}
