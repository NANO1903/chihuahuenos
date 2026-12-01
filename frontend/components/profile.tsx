"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  clearRecovery,
  download,
  resetSessionToken,
  write,
} from "../lib/api";
import type { Account, Submission } from "../lib/contracts";
import { copy } from "../lib/es-MX";
import { dateTime } from "../lib/time";
import {
  allPages,
  Confirm,
  Empty,
  Feedback,
  Field,
  FileField,
  Form,
  formValue,
  Heading,
  Loading,
  Status,
  useResource,
  useWork,
  validateFile,
} from "./ui";

export function PrivateImage({
  path,
  alt,
  version,
}: {
  path: `/${string}`;
  alt: string;
  version: string;
}) {
  const [url, setUrl] = useState<string>(),
    [failed, setFailed] = useState<Error>(),
    [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true,
      object: string | undefined;
    setUrl(undefined);
    setFailed(undefined);
    void download(path)
      .then((blob) => {
        if (!active) return;
        if (!["image/png", "image/jpeg"].includes(blob.type))
          throw new ApiError(415, "UNSUPPORTED_FILE_CONTENT");
        object = URL.createObjectURL(blob);
        setUrl(object);
      })
      .catch((error) => {
        if (active)
          setFailed(
            error instanceof Error ? error : new Error(copy.unavailable),
          );
      });
    return () => {
      active = false;
      if (object) URL.revokeObjectURL(object);
    };
  }, [path, version, reload]);
  return (
    <>
      {url /* eslint-disable-next-line @next/next/no-img-element */ && (
        <img className="private-image" src={url} alt={alt} />
      )}
      <Feedback error={failed} retry={() => setReload(reload + 1)} />
    </>
  );
}
export function Profile({
  account,
  onAccount,
  onExit,
}: {
  account: Account;
  onAccount: (account: Account) => void;
  onExit: () => void;
}) {
  const router = useRouter(),
    profile = useWork(),
    picture = useWork(),
    identity = useWork();
  const submissions = useResource(
    useCallback(() => allPages<Submission>("/me/identity-submissions"), []),
    true,
  );
  const [remove, setRemove] = useState(false),
    [fileKey, setFileKey] = useState(0);
  const attempt = useRef<{ fingerprint: string; key: string }>();
  async function saveProfile(data: FormData) {
    const values = {
      fullName: formValue(data, "fullName").trim(),
      homeAddress: formValue(data, "homeAddress").trim(),
      phoneNumber: formValue(data, "phoneNumber").trim(),
    };
    const changed = Object.fromEntries(
      Object.entries(values).filter(
        ([key, value]) =>
          value && (account[key as keyof typeof values] ?? "") !== value,
      ),
    );
    if (!Object.keys(changed).length) return;
    onAccount((await write<Account>("/me/profile", "PATCH", changed)).data);
    profile.setNotice(copy.done);
  }
  async function savePicture(data: FormData) {
    validateFile(data.get("picture"), true);
    onAccount((await write<Account>("/me/profile/picture", "PUT", data)).data);
    setFileKey((key) => key + 1);
    picture.setNotice(copy.done);
  }
  async function correct(data: FormData) {
    const file = data.get("files");
    validateFile(file);
    const digest = new Uint8Array(
      await crypto.subtle.digest("SHA-256", await (file as File).arrayBuffer()),
    );
    const fingerprint = Array.from(digest, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    if (attempt.current?.fingerprint !== fingerprint)
      attempt.current = { fingerprint, key: crypto.randomUUID() };
    const result = await write<Submission>(
      "/me/identity-submissions",
      "POST",
      data,
      attempt.current.key,
    );
    if (result.data.status === "pending") identity.setNotice(copy.auth.sent);
    attempt.current = undefined;
    setFileKey((key) => key + 1);
    const { read } = await import("../lib/api");
    onAccount((await read<Account>("/me")).data);
    await submissions.refresh();
  }
  const latestStatus = submissions.value?.items.some(
    (record) => record.status === "approved",
  )
    ? "approved"
    : account.identityStatus;
  const mayCorrect = latestStatus === "failed" || latestStatus === "rejected";
  return (
    <>
      <Heading title={copy.profile} />
      <div className="profile-grid">
        <section className="panel">
          <h2>{copy.profile}</h2>
          <p className="muted">{account.email}</p>
          <Feedback error={profile.error} notice={profile.notice} />
          <Form
            key={[
              account.fullName,
              account.homeAddress,
              account.phoneNumber,
            ].join(":")}
            onSubmit={(data) => void profile.run(() => saveProfile(data))}
          >
            <Field
              name="fullName"
              title={copy.auth.name}
              value={account.fullName}
              autoComplete="name"
            />
            <Field
              name="homeAddress"
              title={copy.profileData.address}
              value={account.homeAddress}
              autoComplete="street-address"
              required={false}
            />
            <Field
              name="phoneNumber"
              title={copy.profileData.phone}
              type="tel"
              value={account.phoneNumber}
              autoComplete="tel"
              required={false}
            />
            <button className="primary" disabled={profile.busy} type="submit">
              {copy.profileData.saveProfile}
            </button>
          </Form>
        </section>
        <section className="panel">
          <h2>{copy.profileData.photo}</h2>
          {account.pictureId && (
            <PrivateImage
              path="/me/profile/picture"
              version={account.pictureId}
              alt={copy.profileData.photo}
            />
          )}
          <Feedback error={picture.error} notice={picture.notice} />
          <Form onSubmit={(data) => void picture.run(() => savePicture(data))}>
            <FileField name="picture" photo formKey={fileKey} />
            <button disabled={picture.busy} type="submit">
              {copy.profileData.photoUpdate}
            </button>
          </Form>
        </section>
      </div>
      <section className="panel content-section">
        <div className="inline-heading">
          <h2>{copy.profileData.identity}</h2>
          <Status value={latestStatus} />
        </div>
        <p className="muted">{copy.profileData.retention}</p>
        <Feedback
          error={identity.error ?? submissions.error}
          notice={identity.notice}
          retry={submissions.refresh}
        />
        {submissions.loading && <Loading />}
        {submissions.value && !submissions.value.items.length && <Empty />}
        {submissions.value?.items.length ? (
          <>
            <h3>{copy.profileData.submissions}</h3>
            <ul className="divided">
              {submissions.value.items.map((record) => (
                <li key={record.id}>
                  <Status value={record.status} />
                  {record.submittedAt && (
                    <time dateTime={record.submittedAt}>
                      {dateTime(record.submittedAt)}
                    </time>
                  )}
                  {record.decision?.reason && (
                    <span>
                      <strong>{copy.profileData.reviewReason}</strong> ·{" "}
                      {record.decision.reason}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        {mayCorrect && (
          <Form onSubmit={(data) => void identity.run(() => correct(data))}>
            <FileField name="files" formKey={fileKey} />
            <button className="primary" disabled={identity.busy} type="submit">
              {copy.profileData.correct}
            </button>
          </Form>
        )}
      </section>
      <section className="panel content-section danger-panel">
        <h2>{copy.profileData.deleteAccount}</h2>
        <p>{copy.profileData.deleteNote}</p>
        <button
          type="button"
          className="danger"
          disabled={profile.busy}
          onClick={() => setRemove(true)}
        >
          {copy.profileData.deleteAccount}
        </button>
      </section>
      {remove && (
        <Confirm
          title={copy.profileData.deleteAccount}
          body={<p>{copy.profileData.deleteNote}</p>}
          action={copy.profileData.deleteAccount}
          onClose={() => setRemove(false)}
          onConfirm={() =>
            void profile.run(async () => {
              await write("/me", "DELETE");
              resetSessionToken();
              clearRecovery();
              onExit();
              router.replace("/");
              router.refresh();
            })
          }
        />
      )}
    </>
  );
}
