"use client";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ApiError, page } from "../lib/api";
import {
  endpoint,
  type ApiPath,
  type Page,
  type Query,
  type Trip,
} from "../lib/contracts";
import { copy, label } from "../lib/es-MX";
import { dateTime, money, routeName, toMillis } from "../lib/time";

export function useResource<T>(load: () => Promise<T>, watch = false) {
  const [value, setValue] = useState<T>(),
    [error, setError] = useState<Error>(),
    [loading, setLoading] = useState(true);
  const version = useRef(0);
  const refresh = useCallback(async () => {
    const job = ++version.current;
    try {
      const result = await load();
      if (job === version.current) {
        setValue(result);
        setError(undefined);
      }
      return result;
    } catch (e) {
      if (job === version.current)
        setError(e instanceof Error ? e : new Error(copy.unavailable));
    } finally {
      if (job === version.current) setLoading(false);
    }
  }, [load]);
  const invalidate = useCallback(() => {
    version.current++;
  }, []);
  useEffect(() => {
    setLoading(true);
    setValue(undefined);
    setError(undefined);
    void refresh();
    return invalidate;
  }, [refresh, invalidate]);
  useEffect(() => {
    if (!watch) return;
    const update = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const interval = window.setInterval(update, 10000);
    window.addEventListener("focus", update);
    window.addEventListener("online", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", update);
      window.removeEventListener("online", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [refresh, watch]);
  return { value, error, loading, refresh, setValue };
}
export async function allPages<T>(
  path: ApiPath,
  query: Query = {},
): Promise<Page<T>> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  do {
    const data = await page<T>(
      endpoint(path, { ...query, cursor, limit: 100 }),
    );
    items.push(...data.items);
    if (!data.nextCursor) return { ...data, items };
    if (seen.has(data.nextCursor)) throw new ApiError(503, "API_UNAVAILABLE");
    seen.add(data.nextCursor);
    cursor = data.nextCursor;
  } while (cursor);
  throw new ApiError(503, "API_UNAVAILABLE");
}
export function useWork() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>(),
    [notice, setNotice] = useState("");
  const locked = useRef(false);
  async function run(operation: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      await operation();
    } catch (e) {
      setError(e instanceof Error ? e : new Error(copy.unavailable));
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return { busy, error, setError, notice, setNotice, run };
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-head">
      <div>
        <h1 id="contenido" tabIndex={-1}>
          {title}
        </h1>
        {description && <p>{description}</p>}
      </div>
      {children}
    </div>
  );
}
export function Feedback({
  error,
  notice,
  retry,
}: {
  error?: Error;
  notice?: string;
  retry?: () => void;
}) {
  return (
    <>
      {error && (
        <div className="feedback error" role="alert">
          {error.message}
          {retry && (
            <button type="button" className="quiet" onClick={retry}>
              {copy.retry}
            </button>
          )}
        </div>
      )}
      <div className={notice ? "feedback success" : undefined} role="status">
        {notice}
      </div>
    </>
  );
}
export function Empty({ children }: { children?: ReactNode }) {
  return <div className="empty">{children ?? copy.empty}</div>;
}
export function Loading() {
  return (
    <p className="muted" role="status">
      {copy.loading}
    </p>
  );
}
export function Status({ value }: { value: string }) {
  return (
    <span className="status" data-state={value}>
      {label(value)}
    </span>
  );
}
export function Field({
  name,
  title,
  type = "text",
  value,
  onChange,
  hint,
  required = true,
  autoComplete,
  children,
}: {
  name: string;
  title: string;
  type?: string;
  value?: string | number | null;
  onChange?: (value: string) => void;
  hint?: string;
  required?: boolean;
  autoComplete?: string;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{title}</label>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        {...(onChange
          ? {
              value: value ?? "",
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                onChange(event.currentTarget.value),
            }
          : { defaultValue: value ?? undefined })}
        autoComplete={autoComplete}
        aria-describedby={hint ? id + "-hint" : undefined}
      />
      {children}
      {hint && <small id={id + "-hint"}>{hint}</small>}
    </div>
  );
}
export function Password({
  name = "password",
  title = copy.auth.password,
  isNew = false,
  showRules = isNew,
}: {
  name?: string;
  title?: string;
  isNew?: boolean;
  showRules?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field
      name={name}
      title={title}
      type={visible ? "text" : "password"}
      hint={showRules ? copy.auth.passwordHint : undefined}
      autoComplete={isNew ? "new-password" : "current-password"}
    >
      <button
        className="quiet password-toggle"
        type="button"
        aria-pressed={visible}
        onClick={() => setVisible(!visible)}
      >
        {visible ? copy.auth.hide : copy.auth.show}
      </button>
    </Field>
  );
}
export function FileField({
  name,
  photo = false,
  formKey,
}: {
  name: string;
  photo?: boolean;
  formKey?: number;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>
        {photo ? copy.profileData.photo : copy.auth.document}
      </label>
      <input
        key={formKey}
        id={id}
        name={name}
        type="file"
        required
        accept={
          photo
            ? "image/png,image/jpeg"
            : "image/png,image/jpeg,application/pdf"
        }
        aria-describedby={id + "-hint"}
      />
      <small id={id + "-hint"}>
        {photo ? copy.auth.pictureAllowed : copy.auth.allowed}
      </small>
    </div>
  );
}
export function validateFile(value: FormDataEntryValue | null, photo = false) {
  if (!(value instanceof File) || !value.size)
    throw new ApiError(400, "VALIDATION_ERROR");
  if (value.size > 5 * 1024 * 1024) throw new ApiError(413, "FILE_TOO_LARGE");
  if (
    value.type &&
    !(
      photo
        ? ["image/png", "image/jpeg"]
        : ["image/png", "image/jpeg", "application/pdf"]
    ).includes(value.type)
  )
    throw new ApiError(415, "UNSUPPORTED_FILE_CONTENT");
}
export function Form({
  onSubmit,
  children,
  className,
}: {
  onSubmit: (data: FormData) => void;
  children: ReactNode;
  className?: string;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  };
  return (
    <form method="post" className={className ?? "form"} onSubmit={submit}>
      {children}
    </form>
  );
}
export const formValue = (data: FormData, name: string) =>
  String(data.get(name) ?? "");
export function Confirm({
  title,
  body,
  action,
  cancelLabel = copy.cancel,
  onConfirm,
  onClose,
}: {
  title: string;
  body: ReactNode;
  action: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.returnValue = "";
    dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onClose={(event) => {
        const answer = event.currentTarget.returnValue;
        event.currentTarget.returnValue = "";
        onClose();
        if (answer === "confirm") onConfirm();
      }}
    >
      <h2 id={id}>{title}</h2>
      <div className="dialog-copy">{body}</div>
      <form method="dialog" className="actions">
        <button autoFocus value="cancel">
          {cancelLabel}
        </button>
        <button className="primary" value="confirm">
          {action}
        </button>
      </form>
    </dialog>
  );
}
export function Schedule({
  trip,
  showFare = true,
}: {
  trip: Trip;
  showFare?: boolean;
}) {
  return (
    <div className="schedule">
      <div>
        <small>{copy.trip.departure}</small>
        <strong>{trip.route.origin.name}</strong>
        <time dateTime={trip.departureAt}>
          {dateTime(trip.departureAt, trip.departureTimeZone)}
        </time>
        <small>{trip.departureTimeZone}</small>
      </div>
      <span className="schedule-arrow" aria-hidden="true">
        →
      </span>
      <div>
        <small>{copy.trip.arrival}</small>
        <strong>{trip.route.destination.name}</strong>
        <time dateTime={trip.arrivalAt}>
          {dateTime(trip.arrivalAt, trip.arrivalTimeZone)}
        </time>
        <small>{trip.arrivalTimeZone}</small>
      </div>
      {showFare && (
        <div className="schedule-fare">
          <small>{copy.trip.fare}</small>
          <strong>{money(trip.basePrice, trip.currency)}</strong>
        </div>
      )}
    </div>
  );
}
export function useClock(serverNow?: string) {
  const [sample, setSample] = useState(() => ({
    server: serverNow ? toMillis(serverNow) : Date.now(),
    local: Date.now(),
  }));
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (serverNow) {
      const local = Date.now();
      setSample({ server: toMillis(serverNow), local });
      setTick(local);
    }
  }, [serverNow]);
  useEffect(() => {
    const t = window.setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return sample.server + Math.max(0, tick - sample.local);
}
export function remainingText(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return [Math.floor(seconds / 60), seconds % 60]
    .map((value, index) => (index ? String(value).padStart(2, "0") : value))
    .join(":");
}
export function Table({
  headers,
  caption,
  children,
}: {
  headers: string[];
  caption: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={id}>
      <table>
        <caption id={id} className="sr-only">
          {caption}
        </caption>
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th key={index} scope="col">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
export const tripOption = (trip: Trip) =>
  routeName(trip) + " · " + dateTime(trip.departureAt, trip.departureTimeZone);
