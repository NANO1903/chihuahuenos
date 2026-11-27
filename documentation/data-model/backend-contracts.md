# Backend data contracts

Status: **proposed; no `/v1` endpoint is implemented by this documentation**. The [database model](database.md) is authoritative for persistence. Requirements and proposed acceptance scenarios are in the [index](README.md).

## Current API boundary

The inherited [RoutesController](../../src/routes/routes.controller.ts), [TripsController](../../src/trips/trips.controller.ts), [TicketsController](../../src/tickets/tickets.controller.ts) and [SeatReservationController source](../../src/seatreservation/seatreservation.controller.ts) expose CRUD, not the target purchase workflow. Routes currently require authentication. [CreateTicketDto](../../src/tickets/dto/create-ticket.dto.ts) accepts buyer, price and purchase time; [CreateSeatreservationDto](../../src/seatreservation/dto/create-seatreservation.dto.ts) accepts owner, status and timestamps. Those are not safe target client-controlled fields.

[AuthService.loginUser](../../src/auth/auth.service.ts) currently signs email, password hash and roles without a stable user-ID subject. [AuthGuard](../../src/auth/guards/auth.guard.ts) accepts bearer or cookie tokens, while [Auth](../../src/auth/decorators/auth.decorator.ts) adds Admin to role checks. [AuthController](../../src/auth/auth.controller.ts) also exposes user update/employee-registration operations without those guards. These are implementation gaps, not approved `/v1` behavior. [main.ts](../../src/main.ts) provides DTO whitelist validation and cookie parsing, but neither establishes ownership authorization.

Future authentication must resolve an active request to a stable user UUID and trusted permissions without carrying password hashes. This specification defines the actor required by data operations, not a complete new login/session API. The current [health endpoint](../../src/health/health.controller.ts) and existing routes remain unchanged in this documentation increment. See [migration and compatibility](database.md#migration-and-compatibility-gaps) before enabling the target workflow.

## Wire conventions

| Concern | Target contract |
| --- | --- |
| Prefix and body | All operations below use `/v1`; JSON unless explicitly multipart or binary. Reject unknown writable fields. |
| IDs | UUID strings in path/body; return stable IDs, never array positions or object keys as identity. |
| Dates | UTC ISO 8601 strings with explicit zone; write inputs accept an explicit UTC offset and normalize to UTC. No unzoned local date strings. |
| Money | Nonnegative decimal strings with exactly two fractional digits, within numeric(12,2); currency `MXN`. Never accept numeric floating-point fares from buyers. |
| Success envelope | Single resource: `data` plus `serverNow`. List: `items`, `nextCursor` (string or null), `serverNow`. Timestamps use database wall time. Binary download is the exception. |
| Lists | `limit` integer 1–100, default 20; optional opaque `cursor`. Invalid or filter-mismatched cursor is 400. Keyset order: states by name/ID; routes by ID; trips by departureAt/ID; private history and review queues by createdAt/ID. Ascending order throughout. No implicit total-count promise. |
| Empty result | Lists return 200 with empty items and null cursor. Missing single resource returns 404. |
| Updates | Omitted fields retain their value; null rejected unless explicitly nullable. Server-controlled fields cannot be submitted. |
| Cache | Private responses and all availability/reservation/identity responses use `Cache-Control: no-store`. Catalog requests also bypass caching in this initial version so additions appear on reload. |
| Errors | `error` with `code`, safe `message`, optional `fieldErrors` mapping field paths to messages, plus `serverNow`. No stack, database error text, credentials or rejected file bytes. |

All times in eligibility decisions come from PostgreSQL; UI clocks are advisory. Decimal strings remain strings until deliberately formatted for display. Backend totals use exact decimal arithmetic.

## Response projections

Only listed fields are exposed; ORM entities and their eager relations are never serialized directly. Summary objects are bounded and do not recursively embed related collections.

| Projection | Fields |
| --- | --- |
| `StateView` | `id`, `name`. |
| `RouteView` | `id`, `origin` and `destination` as StateView, `active`. No trips/users embedded. |
| `TripView` | `id`, `route` as RouteView, `departureAt`, `arrivalAt`, `displayTimeZone`, `capacity`, `basePrice`, `currency`, `active`. No tickets or buyers. |
| `SeatView` | `id`, `seatNumber`, `status` (`available`, `held`, `sold`). No holder, reservation ID or another buyer's deadline. |
| `AccountView` | `id`, `fullName`, `email`, `roles`, `identityStatus` (`not_submitted`, `uploading`, `pending`, `approved`, `rejected`, `failed`). Own account only. |
| `ReservationView` | `id`, `trip` as TripView, effective `status`, `createdAt`, `expiresAt`, `closedAt` (nullable), `confirmationId` (nullable), `items` containing `seatId`, `seatNumber`, `unitPrice`, `currency`, plus derived `totalAmount`, `currency`. Owner only; no passenger drafts stored. |
| `TicketView` | `id`, `confirmationId`, `trip` as TripView, `seatId`, `seatNumber`, `passengerFullName`, `unitPrice`, `currency`, `confirmedAt`. Owner only. |
| `ConfirmationView` | `id`, `reservationId`, `confirmedAt`, `tickets` as TicketView array, derived `totalAmount`, `currency`, `paymentMode` fixed `no_charge`. It is not a payment receipt. |
| `IdentityFileView` | `id`, `originalName`, `mediaType`, `sizeBytes`, `storageState`, `deleteAfter`, `deletedAt` (nullable timestamps), `downloadAvailable` boolean. No S3 location/version/digest. |
| `IdentitySubmissionView` | `id`, `status`, `createdAt`, `submittedAt` (nullable), `uploadDeadlineAt`, `failureCode` (nullable), `files` as IdentityFileView array, `review` (null or `decision`, `reason`, `reviewedAt`). No reviewer identity in the buyer projection. |
| Staff identity projection | IdentitySubmissionView plus `applicant` (`id`, `fullName`, `email`) and review `reviewerId`; deletion diagnostics limited to attempts, next attempt, sanitized code. No object keys or password fields. |

ReservationView.closedAt can be null when effective status is expired but stored state has not been reconciled; expiresAt is the effective deadline. A stored confirmed state takes precedence over a now-past expiresAt. IdentityStatus is approved if an approved submission exists; otherwise it is the latest attempt's status, or not_submitted. File download availability considers status, storage state, actor and deadline, not just whether a row exists.

## Catalog operations

Public catalog access is a **change from the current guarded CRUD**, not existing behavior. Staff means Employee or Admin.

| Operation | Permission and input | Result and rules |
| --- | --- | --- |
| `GET /states` | Public; list parameters | 200 StateView list. Catalog includes registered states, even without scheduled trips. |
| `POST /states` | Staff; `name` trimmed 1–80 characters | 201 StateView. Case-insensitive normalized duplicates conflict; no arbitrary geographical code required. |
| `GET /routes` | Public; optional `originStateId`, `destinationStateId`; list parameters | 200 active RouteView list. No hardcoded four-route limit. |
| `GET /routes/:routeId` | Public | 200 RouteView; missing/inactive 404. |
| `POST /routes` | Staff; `originStateId`, `destinationStateId`; optional `active` default true | 201 RouteView; known distinct states; duplicate directed pair 409. |
| `PATCH /routes/:routeId` | Staff; only `active` boolean | 200 RouteView. No endpoint mutation or hard deletion. |
| `GET /trips` | Public; optional `routeId`, `departureFrom`, `departureTo`; list parameters | 200 TripView list. Active route/trip and future departures only; time interval is inclusive from/exclusive to, and from must precede to. |
| `GET /trips/:tripId` | Public | 200 TripView for active future trip; missing, inactive or departed 404. |
| `GET /trips/:tripId/seats` | Public; valid discoverable trip | 200 single-resource envelope whose data has `tripId` and `seats` array ordered by seatNumber. Entire inventory, no pagination; expired holds project available. |
| `POST /trips` | Staff; `routeId`, `departureAt`, `arrivalAt`, `displayTimeZone`, `capacity`, `basePrice`; optional currency MXN and active true | 201 TripView; active route required; future departure, arrival later, positive integer capacity, recognized zone and valid money. Creates numbered seats atomically. |
| `PATCH /trips/:tripId` | Staff; optional create-trip fields | 200 TripView; at least one field. Structural fields allowed only before first reservation; active may change later. Same validation and locking as creation. |
| `GET /admin/routes`, `GET /admin/trips` | Staff; same filters/list parameters plus optional `active` | 200 lists including inactive/past records when not filtered. Makes deactivated resources discoverable to staff without exposing them publicly. |

State renaming/deletion, route deletion, trip deletion and changing existing route endpoints are outside this contract. Staff administration does not bypass historical immutability. Creating a route does not fabricate trips. Own historical booking projections may include inactive or past trip context even though public discovery excludes it.

## Booking operations

These operations require authentication and access only the acting user's records. `GET /me` returns AccountView. Ownership is derived from the authentication subject, never a body/query user ID. Approval is checked at acquisition; it is not required merely to browse routes.

| Operation | Input | Result and rules |
| --- | --- | --- |
| `POST /reservations` | Required Idempotency-Key; `tripId`, nonempty distinct `seatIds` array | 201 ReservationView after atomic allocation. Identity must be approved. All seats must belong to trip; requested count cannot exceed capacity. No price, passenger, owner, state or time input. Replay returns 200 current resource. |
| `GET /me/reservations` | List parameters; optional `status` from reservation states | 200 ReservationView list. Filter uses effective status, including unmaterialized expiry. |
| `GET /reservations/:reservationId` | Path ID only | 200 current ReservationView; other owner's record is 404. |
| `POST /reservations/:reservationId/release` | Empty body | 200 ReservationView after releasing whole set; already released/expired returns current state; confirmed returns 409. Naturally idempotent. |
| `POST /reservations/:reservationId/confirm` | Required Idempotency-Key; `passengers` array with `seatId`, `fullName` | 201 ConfirmationView. Exactly one item for each reserved seat, no duplicates/extras; trimmed name 1–200 characters. Entire reservation confirmed without charge. Replay/identical prior confirmation returns 200. |
| `GET /me/confirmations` | List parameters | 200 ConfirmationView list scoped to buyer. |
| `GET /confirmations/:confirmationId` | Path ID only | 200 ConfirmationView; other owner 404. |
| `GET /me/tickets` | List parameters | 200 TicketView list scoped to buyer. |
| `GET /tickets/:ticketId` | Path ID only | 200 TicketView; other owner 404. |

There is no `/v1` direct ticket creation/update/delete, partial confirmation, seat swap, hold renewal, payment or cancellation operation. Multiple holds per user are supported; no unstated one-hold-per-trip database uniqueness is introduced. Holding one's already-held seat under a fresh key conflicts rather than silently extending it. Identity files belong to the buyer, not each passenger.

## Idempotency

Use a nonempty Idempotency-Key of 1–128 visible ASCII characters on the three operations that require it: reserve, confirm and submit identity. The frontend generates an unpredictable key once per user intent and retains it through uncertain outcomes. Keys are scoped to authenticated actor and operation. The canonical request includes a confirmation's path reservation ID and normalized passenger assignments, or reservation trip/sorted seats. Upload hashing includes ordered file digests and validated metadata. Array reordering of seats/passengers alone does not change a command.

- Same key and matching input returns the same resource's **current** authorized projection, not a new allocation or a snapshot pretending an expired hold is active. Include `Idempotent-Replayed: true` on replay responses.
- Same key with different canonical input returns 409 `IDEMPOTENCY_KEY_REUSED`. Never replace the recorded command.
- A concurrent identical database command waits for its transaction; after commit it replays. Lock timeout returns 503 and the client retains the same key.
- For confirmation with a new key after prior confirmation, identical passenger assignments recover the existing confirmation. Different assignments return 409 `CONFIRMATION_MISMATCH` and do not edit tickets.
- Invalid input or a rolled-back booking failure leaves no committed command; retry may succeed if conditions change. An upload has durable processing/failed states because S3 is not part of the database transaction. A failed upload replay returns its failed submission; a new attempt requires a new key.

## Identity operations

| Operation | Permission and input | Result and rules |
| --- | --- | --- |
| `POST /me/identity-submissions` | Authenticated owner; required Idempotency-Key; multipart `files` with one or two parts | 202 IdentitySubmissionView with Location pointing to its resource; accepted upload may be uploading or pending. Same-key replay is 202 while uploading, otherwise 200. No target user, status, reviewer, object key or content URL input. |
| `GET /me/identity-submissions` | Owner; list parameters | 200 own IdentitySubmissionView history. |
| `GET /me/identity-submissions/:submissionId` | Owner | 200 IdentitySubmissionView, including rejection/failure and retained review after file deletion. |
| `GET /admin/identity-submissions` | Staff; optional status; list parameters | 200 staff projection list; status defaults to pending. Explicit status can request uploading, approved, rejected or failed. |
| `GET /admin/identity-submissions/:submissionId` | Staff | 200 staff projection for review and retention follow-up. |
| `POST /admin/identity-submissions/:submissionId/review` | Staff other than applicant; `decision` approved/rejected; rejection requires `reason` 1–500 characters | 201 updated staff projection after atomic decision. Exact repeat by same reviewer returns 200 without changing reviewedAt/deletion deadline; another decision/reviewer returns 409. Approval requires reason absent or null. |
| `GET /identity-files/:fileId/content` | Owner or staff; status/retention authorization enforced | 200 binary attachment with correct verified media type and sanitized filename; no-store, no content sniffing. No S3 redirect or public URL. |

Allow JPG/JPEG, PNG or PDF names matching verified content; treat browser media types as untrusted hints. Zero bytes, malformed content and mismatched file structure are invalid. Each file maximum is 5,242,880 bytes; total content maximum is 10,485,760 bytes. Limit the file stream itself regardless of Content-Length; multipart transport overhead is not counted as file content. Use 400 for missing/extra parts or malformed metadata, 413 for byte limits, and 415 for unsupported/misrepresented content. All validation must pass before pending status is granted.

A new submission is rejected with 409 while an earlier one is uploading/pending or after approval. Rejected/failed attempts can be replaced by a new submission with a fresh key, without changing previous rows. Downloads are allowed only for pending/approved/rejected submissions whose file is stored, not overdue and not failed/deleted. Before content is ready return 409; unavailable/due/deleted content returns 410. Other owners receive 404 before storage checks. A transient S3 error returns 503 without exposing location information.

At review time schedule deletion thirty days later for every file. A failed deletion does not restore download permission. Manual review has no implicit approval, automatic expiration or OCR. These API operations require a future S3 integration and recovery/deletion worker described in the [file lifecycle](database.md#file-lifecycle).

## Access and errors

Bearer or cookie authentication may supply the actor; neither permits trusting user IDs/roles sent in the body. The target authentication layer must validate the stable subject and current privileges. Cookie-authenticated unsafe methods require CSRF protection and trusted-origin enforcement, with HttpOnly/Secure production cookies. Session issuance and CSRF-token endpoints belong to the authentication increment; this specification does not claim the inherited cookie configuration already meets this requirement.

| HTTP | Stable codes / conditions | Client consequence |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_CURSOR` | Correct fields; never silently accept client price/owner/time overrides. |
| 401 | `AUTHENTICATION_REQUIRED` | Authenticate, then recover current state before retrying. |
| 403 | `FORBIDDEN`, `IDENTITY_REQUIRED`, `SELF_REVIEW_FORBIDDEN`, `CSRF_REJECTED` | Explain the missing permission/identity step; do not retry automatically. |
| 404 | `NOT_FOUND` | Unknown or inaccessible private record; public inactive/missing catalog resource. |
| 409 | `SEAT_UNAVAILABLE`, `RESERVATION_RELEASED`, `RESERVATION_CONFIRMED`, `CONFIRMATION_MISMATCH`, `TRIP_UNAVAILABLE`, `TRIP_DEPARTED`, `TRIP_LOCKED`, `DUPLICATE_RESOURCE` | Reload affected resource; no partial allocation or hidden correction. |
| 409 | `IDEMPOTENCY_KEY_REUSED`, `IDENTITY_SUBMISSION_IN_PROGRESS`, `IDENTITY_ALREADY_APPROVED`, `REVIEW_ALREADY_FINAL`, `FILE_NOT_READY` | Recover existing resource or correct action; do not invent a replacement command on network retry. |
| 410 | `RESERVATION_EXPIRED`, `FILE_UNAVAILABLE` | Obtain a new hold after new selection, or show content is unavailable. |
| 413 / 415 | `FILE_TOO_LARGE` / `UNSUPPORTED_FILE_CONTENT` | Select compliant content; no pending verification created from invalid files. |
| 503 | `RETRYABLE_TRANSACTION_FAILURE`, `STORAGE_UNAVAILABLE` | Outcome may be unknown to caller; retain key, recover state, and retry with backoff. |

`SEAT_UNAVAILABLE` may include only conflicting seat IDs from the caller's requested set; never holder details. A failed confirmation due to expiry returns 410, while a GET of that reservation returns 200 with status expired. A previously confirmed reservation is recovered before evaluating its old expiry. Unhandled errors use a sanitized 500 `INTERNAL_ERROR`; clients treat mutations with lost/uncertain results as recoverable commands, not proven failures.

Public contracts must be reviewed against [V-01 through V-18](README.md#proposed-verification-scenarios) before implementation acceptance. This document describes no executed API test.
