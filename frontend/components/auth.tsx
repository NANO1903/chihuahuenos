"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { ApiError, clearRecovery, write } from "../lib/api";
import { type Account, type IdentityStatus } from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import { staffRole } from "../lib/policy";
import {
  Empty,
  Feedback,
  Field,
  FileField,
  Form,
  Heading,
  Password,
  Status,
  formValue,
  useWork,
  validateFile,
} from "./ui";

export type AuthMode = "signin" | "register" | "password";
export function Auth({
  mode,
  returnTo,
  onSignIn,
  onPasswordComplete,
  passwordReady,
}: {
  mode: AuthMode;
  returnTo?: string;
  onSignIn: (account: Account) => void;
  onPasswordComplete: (account: Account) => void;
  passwordReady: boolean;
}) {
  const router = useRouter(),
    work = useWork();
  const attempt = useRef<{ fingerprint: string; key: string }>();
  const [registration, setRegistration] = useState<IdentityStatus>();
  const [recover, setRecover] = useState(false);
  const signinHref =
    "/ingresar" + (returnTo ? "?volver=" + encodeURIComponent(returnTo) : "");
  const submit = (data: FormData) =>
    void work.run(async () => {
      const password = formValue(data, "password");
      if (
        mode !== "signin" &&
        (password.length < 12 || new TextEncoder().encode(password).length > 72)
      )
        throw new Error(copy.auth.passwordHint);
      if (mode === "signin") {
        const account = (
          await write<Account>("/session", "POST", {
            email: formValue(data, "email"),
            password,
          })
        ).data;
        clearRecovery();
        onSignIn(account);
        if (account.passwordChangeRequired)
          router.push(
            "/cambiar-contrasena" +
              (returnTo ? "?volver=" + encodeURIComponent(returnTo) : ""),
          );
        else
          router.push(
            returnTo ??
              (staffRole(account.roles) ? "/operacion" : "/cuenta/carrito"),
          );
        router.refresh();
      } else if (mode === "register") {
        const file = data.get("files");
        validateFile(file);
        const content = await (file as File).arrayBuffer();
        const digest = Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", content)),
          (byte) => byte.toString(16).padStart(2, "0"),
        ).join("");
        const fingerprint = JSON.stringify([
          data.get("fullName"),
          data.get("email"),
          password,
          digest,
        ]);
        if (attempt.current?.fingerprint !== fingerprint)
          attempt.current = { fingerprint, key: crypto.randomUUID() };
        const result = await write<{
          attemptId: string;
          status: IdentityStatus;
        }>("/registrations", "POST", data, attempt.current.key);
        attempt.current = undefined;
        setRegistration(result.data.status);
      } else {
        try {
          const account = (
            await write<Account>("/session/password", "PUT", { password })
          ).data;
          onPasswordComplete(account);
          router.push(returnTo ?? "/operacion");
          router.refresh();
        } catch (error) {
          if (error instanceof ApiError && [401, 403].includes(error.status))
            setRecover(true);
          throw error;
        }
      }
    });
  if (mode === "register" && registration)
    return (
      <section className="auth-card">
        <Heading
          title={copy.auth.sent}
          description={
            registration === "pending"
              ? copy.auth.sentNote
              : copy.auth.processing
          }
        />
        <p>
          <Status value={registration} />
        </p>
        <Link className="button primary" href={signinHref}>
          {copy.signIn}
        </Link>
      </section>
    );
  if (mode === "password" && (!passwordReady || recover))
    return (
      <section className="auth-card">
        <Heading title={copy.auth.passwordTitle} />
        <Empty>{copy.auth.recoverRestricted}</Empty>
        <Link className="button primary" href={signinHref}>
          {copy.signIn}
        </Link>
      </section>
    );
  return (
    <section className="auth-card">
      <Heading
        title={
          mode === "signin"
            ? copy.signIn
            : mode === "register"
              ? copy.register
              : copy.auth.passwordTitle
        }
        description={
          mode === "signin"
            ? copy.auth.signInIntro
            : mode === "register"
              ? copy.auth.registerIntro
              : copy.auth.passwordIntro
        }
      />
      <Feedback error={work.error} />
      <Form onSubmit={submit}>
        {mode === "register" && (
          <Field name="fullName" title={copy.auth.name} autoComplete="name" />
        )}
        {mode !== "password" && (
          <Field
            name="email"
            title={copy.auth.email}
            type="email"
            autoComplete="username"
          />
        )}
        <Password
          isNew={mode !== "signin"}
          title={
            mode === "password" ? copy.auth.newPassword : copy.auth.password
          }
        />
        {mode === "register" && (
          <>
            <FileField name="files" />
            <p className="muted">{copy.profileData.retention}</p>
          </>
        )}
        <button className="primary" disabled={work.busy} type="submit">
          {work.busy
            ? copy.saving
            : mode === "signin"
              ? copy.signIn
              : mode === "register"
                ? copy.register
                : copy.save}
        </button>
      </Form>
      {mode === "signin" && (
        <Link
          className="text-link"
          href={
            "/registro" +
            (returnTo ? "?volver=" + encodeURIComponent(returnTo) : "")
          }
        >
          {copy.register}
        </Link>
      )}
      {mode === "register" && (
        <Link className="text-link" href={signinHref}>
          {copy.signIn}
        </Link>
      )}
    </section>
  );
}
