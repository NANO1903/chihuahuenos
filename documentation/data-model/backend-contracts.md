# Backend data contracts

Status: **implemented for backend v1**. The routes below use `/v1`. See the [database model](database.md) for design and [verification](../verification.md) for executed checks. The [frontend guide](frontend-consumption.md) describes the planned client integration.

## Legacy API cutover

The bootstrap registers `/v1` and the public `/health` probe. The inherited CRUD source and public-schema tables are available as historical references.

The inherited [route](../../src/routes/routes.controller.ts), [trip](../../src/trips/trips.controller.ts), [reservation](../../src/seatreservation/seatreservation.controller.ts) and [ticket](../../src/tickets/tickets.controller.ts) controllers expose CRUD. Routes currently require authentication. Inherited booking DTOs accept fields such as buyer, price and timestamps that the target derives on the server.

The [inherited auth service](../../src/auth/auth.service.ts) signs a password hash and roles into tokens without a stable user-ID subject. The [inherited auth controller](../../src/auth/auth.controller.ts) has user update and employee registration operations that lack the target authorization checks. V1 requires stable subject resolution, current privileges and bounded response projections. Keep password hashes and raw ORM relations out of API responses and session claims.

## Wire conventions

| Concern | Proposed contract |
| --- | --- |
| IDs, times and money | UUID strings, UTC ISO 8601 instants, exact MXN decimal strings with two fractional digits. Trip writes supply explicit-offset instants and their respective IANA zones. |
| Success responses | Single-resource reads and writes return `{ data, serverNow }`. List reads return `{ items, nextCursor, serverNow }`. Downloads and 204 responses are exceptions. |
| Lists | Optional opaque `cursor` and integer `limit` (1–100, default 20). Use a stable order with an ID tie-breaker. Return an empty list on no matches and reject a cursor from a different filter. |
| Inputs | JSON unless multipart is specified. Reject unknown fields and client-supplied owner, role grants outside staff management, prices, state transitions or timestamps. Omitted patch fields retain existing values. |
| Time and caching | Use database time for eligibility, deadlines and `serverNow`. Catalogue, availability, account and staff reads use `Cache-Control: no-store` for v1. |
| Error envelope | `{ error: { code, message, fieldErrors?, details? }, serverNow }`. Include `details` only for documented, caller-authorized recovery fields. Messages are safe to show and omit internal database, credential and storage details. |

## Response projections

| Projection | Contents |
| --- | --- |
| State and route | A state has `id` and `name`. A route has `id`, `origin` and `destination` as bounded states. |
| Trip | `id`, `route`, `departureAt`, `arrivalAt`, `departureTimeZone`, `arrivalTimeZone`, `capacity`, `basePrice`, `currency`. Staff views add `salesStatus`, `revision` and nullable `firstReservedAt`. Preview adds a `seats` array. |
| Public seat | `id`, `seatNumber` and effective `status` (`available`, `held` or `purchased`). Keep purchaser IDs and hold details private. |
| Account | `id`, `fullName`, `email`, `roles` and `identityStatus`. |
| Hold and cart | A hold has `id`, `seatId`, `seatNumber`, `unitPrice`, `currency`, effective `status` and `expiresAt`. A cart has `id`, `trip`, `tripSalesStatus`, `passengerCount`, `revision`, `liveHolds`, `totalAmount` and `currency`. |
| Purchase and item | A purchase has `id`, `cartId`, `trip`, `purchasedAt`, `totalAmount` (original), `currency`, `paymentMode` fixed to `no_charge`, `status` and `items`. Each item has `id`, `seatId`, `seatNumber`, `unitPrice`, nullable `cancelledAt` and nullable `ticket`. |
| Ticket | `id`, `purchasedSeatId`, `passengerFullName`, `seatNumber`, `trip`, `issuedAt`, `status` (`valid` or `cancelled`), and `qrPayload` equal to the ticket ID. |
| Trip history | `purchaseId`, `trip`, `purchasedAt`, `purchaseStatus` and `remainingSeatCount`. |
| Identity | An applicant’s submission has `id`, `status`, nullable `submittedAt` and nullable `decision` with `result`, `reason` and `reviewedAt`. Staff summaries include `applicant` with ID and name, `submissionId` and `status` (`pending`, `in_revision`, `approved` or `rejected`). The claim-scoped view alone includes `claimId` and file metadata. |
| Staff profile | `id`, `fullName`, `contactEmail`, `role`, `status`, `revision` and `editing`. Only the editor gets their active `claimId`. Staff detail also provides `unfinishedReviewCount` for access-change preview. |

## Accounts and sessions

| Operation | Access and input | Result |
| --- | --- | --- |
| `POST /registrations` | Public, trusted origin. Multipart `fullName`, `email`, `password` and evidence parts named `files`. Required `Idempotency-Key`. | 202 after recording a recoverable attempt. Return `attemptId` and safe status without creating a session. Evidence becomes reviewable only after durable storage. |
| `POST /session` | Public, trusted origin. Email and password. | 200 Account and a seven-day HttpOnly session cookie. Use Secure cookies in production. Credential failures get a generic 401. |
| `DELETE /session` | Same-origin logout with applicable CSRF protection. | 204, end the authenticated session and clear the cookie. |
| `GET /me` | Authenticated. | 200 own Account. Read current identity and effective roles. Include the customer's own `homeAddress`, `phoneNumber` and private picture reference when set. |
| `PATCH /me/profile` | Authenticated customer. Update `fullName`, `homeAddress` or `phoneNumber`. | 200 updated own profile. |
| `PUT /me/profile/picture` | Authenticated customer. One PNG or JPEG in multipart `picture`, up to 5 MiB. | 200 updated own profile with a private picture reference. |
| `GET /me/profile/picture` | Authenticated customer. | 200 owner-only picture attachment, or 404 when absent. |
| `PUT /session/password` | Restricted first-sign-in staff session, trusted origin and CSRF token. Body takes `password`. | 200 Account and a new seven-day session. Previous sessions are revoked. |
| `DELETE /me` | Authenticated customer. Sent after explicit confirmation in the profile modal. | 204 after account deletion. Revoke all sessions and clear the session cookie. |

Resolve current role and active staff status on each staff request. Protect unsafe cookie-authenticated requests with CSRF and trusted-origin checks. Pending and rejected applicants can authenticate and browse. The sign-in flow returns the buyer to the requested task and refreshes cart and account state. Password reset and account recovery are unavailable in v1 while ownership verification is unavailable. Profile changes and account deletion apply to the authenticated customer only. Follow the database model for historical records.

## Catalogue operations

| Operation | Access and input | Result |
| --- | --- | --- |
| `GET /states`, `GET /routes`, `GET /routes/:routeId` | Public. Route lists accept origin and destination state IDs. | 200 lists or one route. An existing route may have zero open departures. |
| `GET /trips`, `GET /trips/:tripId`, `GET /trips/:tripId/seats` | Public. Trip lists accept `routeId` and explicit-offset `departureFrom` / `departureTo` (inclusive start, exclusive end). | 200 open, future trips or inventory. Inventory returns `{ tripId, seats }` in `data`, ordered by seat number. Unavailable public trip details and inventory return 404. |
| `POST /states`, `POST /routes` | Employee or Admin. State name, or known distinct origin/destination state IDs. | 201. A duplicate direction returns 409 and the existing route ID to staff. The reverse direction remains separate. |
| `PATCH /states/:stateId` | Employee or Admin. Correct the display `name`. | 200 when the correction preserves affected protected itineraries. Return 409 `TRIP_LOCKED` if a protected trip would change. |
| `GET /admin/trips`, `GET /admin/trips/:tripId` | Employee or Admin. List accepts the trip filters and `salesStatus`. | 200, including draft, open, closed and past trips. Detail supports a private preview with current itinerary, fare, numbered seats and revision. |
| `POST /trips`, `PATCH /trips/:tripId` | Employee or Admin. Route, endpoint instants and zones, capacity and base fare. Patch takes an expected revision and at least one field. | 201 draft on create, 200 on update. Validate arrival after departure by instant. Create or rebuild the numbered inventory atomically when needed. A stale patch returns 409. If the first hold protects any submitted field, return `TRIP_LOCKED`. |
| `POST /trips/:tripId/publish`, `POST /trips/:tripId/close` | Employee or Admin. Expected revision. | 200 new sales state. Publish a valid future draft or close an open trip. Closure leaves existing holds on their original deadlines and preserves purchase access. |

Catalogue writes use `name`, `originStateId`, `destinationStateId`, `routeId`, `departureAt`, `departureTimeZone`, `arrivalAt`, `arrivalTimeZone`, `capacity`, `basePrice` and `revision` where applicable. Route endpoints remain fixed after creation. The duplicate-direction response provides `details.routeId` so staff can open the result with the usual route detail request.

## Booking operations

All operations are purchaser-scoped and require an authenticated subject. Reads and writes on another buyer’s cart, purchase or ticket return 404.

| Operation | Input | Result |
| --- | --- | --- |
| `GET /me/cart` | List parameters. | 200 cart entries with unexpired, unpaid holds or a still-open confirmed count. Use the returned data to recover after login or interruption. |
| `PUT /me/cart/trips/:tripId` | `passengerCount`, a positive integer within capacity. Updating an existing entry also requires `cartId` and `revision`. | 201 new open entry or 200 updated entry for an open, future trip. A lower count than the number of live holds returns 409 until the buyer releases those seats. Existing holds keep their deadlines. |
| `POST /me/cart/:cartId/holds` | One `seatId` and a required `Idempotency-Key`. | 201 new hold for an approved buyer when the trip is open, the seat is available and the cart has room. The seat becomes unavailable to other buyers as soon as the operation commits. |
| `POST /me/cart/:cartId/holds/:holdId/release` | Empty body. | 200 current hold after independently releasing it. Repeating a release or releasing an expired hold returns its current state. A converted hold returns 409 with the owned purchase ID. |
| `POST /me/cart/:cartId/checkout` | Cart `revision`, exact set of `holdIds` and a required `Idempotency-Key`. | 201 Purchase after converting the complete valid set for this trip. Requires a live hold for every confirmed passenger and a future departure. Existing holds remain eligible after sales close. A new key against a converted cart returns 409 `CART_ALREADY_CHECKED_OUT` with `details.purchaseId`. |
| `GET /me/purchases`, `GET /me/purchases/:purchaseId` | List optionally filters by purchase state. | 200 own purchases, including those awaiting names or with cancelled items. |
| `POST /me/purchases/:purchaseId/issue-tickets` | Required `Idempotency-Key` and `passengers` array. Provide one `{ purchasedSeatId, fullName }` per remaining uncancelled seat. Trim names and require 1–200 characters. | 201 updated Purchase with all tickets issued together. A changed seat set returns 409 so the UI can reload. A wholly cancelled purchase or a trip at or past departure cannot issue. |
| `POST /me/purchases/:purchaseId/seats/:purchasedSeatId/cancel` | Empty body. | 200 updated Purchase. A first cancellation requires a time strictly before departure. It releases only the item’s seat and invalidates its ticket if issued. Repeating a completed cancellation returns current state, including after departure. |
| `GET /me/tickets/:ticketId` | Path ID. | 200 own issued or cancelled ticket. The QR identifies the ticket and its current status determines validity. |
| `GET /me/trips` | `scope=upcoming\|history`, list parameters. | 200 purchase-linked trip entries. Upcoming includes future departures with remaining seats. History includes departed trips and wholly cancelled purchases. |

The original party fare is the final per-passenger fare times the confirmed count. The buyer may purchase for others. Purchase input carries hold IDs, with no passenger or payment fields. Name submission happens on the purchased items. Pending items contain no QR. Checkout, issuance and cancellation all evaluate the departure cutoff against database time after acquiring locks.

For example, a cart of two has holds created two minutes apart. Checkout with both hold IDs after the older one expires returns 409 `HOLD_EXPIRED` and leaves the newer hold intact. If checkout completed before either expired and the response was lost, replay with the original key returns the same Purchase with 200 even after both old deadlines.

## Idempotency

Use one unpredictable key per operation intent. A key is 1–128 visible ASCII characters, scoped to the actor and operation. Registration uses a separate public-attempt namespace and safe replay verification. Fingerprint normalized input, including path IDs and sorted sets of holds or names. Use the same key for the same intent across timeouts.

- A matching booking replay returns 200 and the same authorized resource’s current state with `Idempotent-Replayed: true`. Replay precedes checks of the old deadline. A converted cart with matching original selection can recover its prior purchase by the original command or by reading owned purchases.
- A reused key with changed input returns 409. New or materially changed intent uses a new key. A rolled-back operation commits no booking result. A duplicate attempt cannot extend a hold, add a second purchase to one cart or issue duplicate tickets.
- Identity uploads have durable processing and failed states because content storage is separate from PostgreSQL. Recover the same attempt with the same key and files. Registration recovery never returns a login cookie or private evidence. Use an authenticated replacement attempt after a known failed upload or rejection.

## Identity operations

| Operation | Access and input | Result |
| --- | --- | --- |
| `GET /me/identity-submissions` | Authenticated applicant. | 200 own history and decisions, including prior rejection reasons. |
| `POST /me/identity-submissions` | Authenticated applicant correcting rejected or failed evidence. Multipart `files`, required `Idempotency-Key`. | 202 recoverable submission, pending only after files are durable. A current upload, current pending review or existing approval blocks a new submission. |
| `GET /admin/identity-submissions` | Employee or Admin. Optional `status` from staff submission statuses. | 200 summaries. Pending and **In revision** entries are visible by default. Filter by approved or rejected to see completed decisions. |
| `POST /admin/identity-submissions/:submissionId/claim` | Employee or Admin. Empty body. | 201 exclusive applicant claim and review view. A repeat by the current claimant returns the same claim. Other reviewers get 409 and the status, with no evidence. |
| `GET /admin/identity-submissions/:submissionId/claims/:claimId/files/:fileId` | Employee or Admin holding the exact active claim. | 200 attachment with a sanitized filename and no-store headers. A transient retrieval error leaves the review undecided. |
| `POST /admin/identity-submissions/:submissionId/review` | Employee or Admin holding the exact active claim. `claimId`, `decision` (`approved` or `rejected`) and `reason` required for rejection or optional for approval. | 201 decision that atomically ends the claim. A repeat of the same result and claim ID by its original active reviewer returns 200. Other reviewers and stale claims cannot decide. |

Staff cannot review their own application. Claimants must still have staff access at download or decision time. Identity outcomes and correction information appear in the system. Registration and correction accept one official ID file in PNG, JPG or PDF, up to 5 MiB. Reject oversized or unsupported content before it enters review. Retain the file for 30 days after approval or rejection. Review timing and unreviewed-file and audit retention remain open. See the [file lifecycle](database.md#file-lifecycle).

## Staff management operations

Only an active admin can use these operations. Preview reads present target identity, current role, revision and edit state. The UI previews resulting authority and the effect of removal on unfinished reviews before submitting an access change.

| Operation | Input | Result |
| --- | --- | --- |
| `GET /admin/staff`, `GET /admin/staff/:staffId` | Directory accepts search and optional role/status. | 200 list or profile. Default directory excludes removed staff and identifies entries pending activation. |
| `POST /admin/staff` | `fullName`, login `email` and `role` (`Employee` or `Admin`). The login email initializes the staff contact email. | 201 pending profile with the selected role. A possible existing staff match returns 409 with `details.staffId` where the record is admin-visible. A conflict involving a customer login reveals no customer details. The admin shares the temporary password outside the application. Additional duplicate matching rules remain open. |
| `POST /admin/staff/:staffId/activate` | Active admin managing another staff member. Body takes `temporaryPassword`. | 200 active staff profile. Temporary credentials expire in 24 hours and permit only password replacement and logout after login. Reissuing a pending replacement revokes earlier sessions. |
| `POST /admin/staff/:staffId/edit-claim` | Empty body. | 201 exclusive edit claim and latest profile. Repeat by the holder recovers the claim. Other admins see **Editing** and receive 409. |
| `DELETE /admin/staff/:staffId/edit-claim/:claimId` | Holder of the specified claim. | 204 explicit cancel. A stale claim cannot end a newer editor’s claim. |
| `PATCH /admin/staff/:staffId` | `claimId`, `revision` and ordinary staff fields (`fullName`, `contactEmail`). | 200 updated profile with original role. A successful save closes the claim. Admins may edit their own ordinary details. |
| `POST /admin/staff/:staffId/role`, `POST /admin/staff/:staffId/remove` | `claimId` and `revision`. The role operation also takes `role`. | 200 updated profile and closed claim. The actor must differ from the target. The transaction preserves an active admin. Removal invalidates staff authorization immediately and returns unfinished identity reviews to pending. |

## Access and errors

| Status | Codes | Caller behavior |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_CURSOR` | Correct inputs while retaining valid entries. |
| 401 / 403 | `AUTHENTICATION_REQUIRED`, `PASSWORD_CHANGE_REQUIRED`, `FORBIDDEN`, `IDENTITY_REQUIRED`, `SELF_CHANGE_FORBIDDEN`, `CSRF_REJECTED` | Sign in, recover current authority, or explain the required step. |
| 404 | `NOT_FOUND` | Show that the record or public trip is unavailable. |
| 409 | `SEAT_UNAVAILABLE`, `CART_CHANGED`, `CART_INCOMPLETE`, `HOLD_EXPIRED`, `TRIP_UNAVAILABLE`, `TRIP_DEPARTED`, `TRIP_LOCKED`, `STALE_REVISION` | Reload the affected state. An incomplete checkout creates zero purchased seats. |
| 409 | `PURCHASE_CHANGED`, `ALREADY_ISSUED`, `HOLD_ALREADY_PURCHASED`, `CART_ALREADY_CHECKED_OUT`, `IDEMPOTENCY_KEY_REUSED` | Recover the existing resource or correct the request. For converted owned carts and holds, use `details.purchaseId`. |
| 409 | `REVIEW_CLAIMED`, `STAFF_EDIT_CLAIMED`, `CLAIM_LOST`, `REVIEW_ALREADY_FINAL`, `LAST_ACTIVE_ADMIN`, `DUPLICATE_RESOURCE`, `IDENTITY_SUBMISSION_IN_PROGRESS` | Preserve current state and present the applicable next step. |
| 410 / 413 / 415 | `FILE_UNAVAILABLE`, `FILE_TOO_LARGE`, `UNSUPPORTED_FILE_CONTENT` | Explain the evidence issue using the adopted file policy. |
| 503 | `RETRYABLE_TRANSACTION_FAILURE`, `STORAGE_UNAVAILABLE` | Retry safely with the same key where applicable or recover the authoritative resource. |

Evidence retrieval, role and status errors must never expose unrelated records. A failed or timed-out request alone is insufficient to infer checkout success. See the [proposed verification scenarios](README.md#proposed-verification-scenarios).
