# Database model

Status: **proposed**. This is the persistence design for the [v1 customer decisions](../customer-experience/v1-service-decisions.md), [employee stories](../employee-experience/user-stories.md) and [admin stories](../admin-experience/user-stories.md). See the [requirements and scenarios](README.md) for traceability.

## Current implementation evidence

| Existing code | Observed boundary |
| --- | --- |
| [User](../../src/auth/entities/User.entity.ts) | UUID, unique email, password field and a simple array of roles. |
| [Route](../../src/routes/entities/route.entity.ts) and [Trip](../../src/trips/entities/trip.entity.ts) | Route endpoints are text. Trip dates, capacity and price are stored as text. |
| [SeatReservation](../../src/seatreservation/entities/seatreservation.entity.ts) and its [service](../../src/seatreservation/seatreservation.service.ts) | One-to-one trip and user links, boolean status and direct repository writes. |
| [Ticket](../../src/tickets/entities/ticket.entity.ts) and its [service](../../src/tickets/tickets.service.ts) | Direct ticket inserts, text seat/price/time, and eager relation loading in reads. |
| [AppModule](../../src/app.module.ts) | Configured PostgreSQL and optional local schema synchronization. |

These observations are from source. Existing rows and deployed schema require inspection before migration.

## Conventions

Use UUIDs for resource IDs, `timestamptz` for business instants and exact `numeric(12,2)` fares in MXN. The API uses UTC instants and decimal strings. Use server-managed timestamps and decisions. Store business history with restricting foreign keys and retain actor IDs for attribution. Keep identity evidence bytes in private storage and credentials out of business records and API projections.

## Relationship overview

```mermaid
erDiagram
    USER ||--o{ SESSION : authenticates
    USER ||--o| STAFF_PROFILE : has
    STAFF_PROFILE ||--o| STAFF_EDIT_CLAIM : receives
    USER ||--o{ IDENTITY_SUBMISSION : submits
    USER ||--o| REVIEW_CLAIM : is_under_review
    IDENTITY_SUBMISSION ||--o{ IDENTITY_FILE : contains
    IDENTITY_SUBMISSION ||--o| REVIEW_DECISION : receives
    STATE ||--o{ ROUTE : origin
    STATE ||--o{ ROUTE : destination
    ROUTE ||--o{ TRIP : schedules
    TRIP ||--|{ TRIP_SEAT : contains
    USER ||--o{ CART_ENTRY : owns
    TRIP ||--o{ CART_ENTRY : groups
    CART_ENTRY ||--o{ SEAT_HOLD : includes
    TRIP_SEAT ||--o{ SEAT_HOLD : hold_history
    CART_ENTRY ||--o| PURCHASE : becomes
    PURCHASE ||--|{ PURCHASED_SEAT : includes
    SEAT_HOLD ||--o| PURCHASED_SEAT : converts_to
    TRIP_SEAT ||--o{ PURCHASED_SEAT : purchase_history
    PURCHASED_SEAT ||--o| ISSUED_TICKET : issues
```

The seat-to-hold and seat-to-purchase relationships show historical rows. The current allocation is recorded on the seat.

## Accounts and staff

| Record | Stored data and invariants |
| --- | --- |
| User | UUID, normalized unique login email, name, credential hash where provisioned, and timestamps. The session resolves a stable user ID. The effective identity status comes from verification records. |
| Customer profile | User ID, name, home address, phone number and private profile-picture reference. Only the owner can edit these fields or request account deletion. |
| Session | User ID, verifier digest, issue time, expiry exactly seven days after issuance and nullable revocation time. Logout revokes the session. Each request resolves current actor permissions. |
| Staff profile | UUID, user ID (unique), staff display name and contact email, role (`Employee` or `Admin`), status (`pending_activation`, `active`, `removed`) and revision. Admin includes employee authority. A pending profile is visible to admins after creation and does not count toward active admin continuity. |
| Staff edit claim | One active claim per staff profile. Contains a generated claim ID, editor ID, target ID, starting revision and claim time. A successful save or explicit cancel releases it. An older claim ID cannot save after the profile has been reclaimed. |
| Staff and catalogue audit | Actor, target, operation and database timestamp. Preserve completed identity decisions and record role changes, removal and catalogue changes against the stable actor ID. |

An active admin can edit their own ordinary staff details. Staff contact email is separate from the account’s login email. Role changes and removal target another staff member. Active roles are read from the database on each staff request, including those made with an existing session. Staff authority grants review, catalogue or staff-management actions as applicable. Customer profile modification and account erasure belong to the customer. Ticket cancellation belongs to the purchaser.

Serialize changes to staff access under a common authorization lock. Staff writes take its shared side before locking the affected resources and recheck current privileges. Role changes, removal and activation take its exclusive side, recheck the actor and protect the last active admin in the same transaction. Removal clears the former staff member’s unfinished review claims and releases staff edit claims held by them or on their profile. Demotion to Employee releases their admin edit claims and preserves employee review authority. Keep initial credential delivery, additional duplicate matching criteria and abandoned edit recovery open.

On confirmed deletion, disable sign-in, revoke all sessions and remove the editable customer profile data, including its picture. Keep a non-authenticating account reference where needed to preserve relational integrity. The handling of linked bookings, identity and audit history requires a separate policy decision.

## Catalogue and trips

| Record | Stored data and invariants |
| --- | --- |
| State | Normalized, unique name with the approved display label. A label correction is allowed only while it would leave every protected trip’s itinerary intact. |
| Route | Distinct origin and destination state IDs, unique as an ordered pair. The reverse direction is a separate record. Preserve endpoint identities for existing trips. |
| Trip | Route ID, departure and arrival instants, separate `departure_time_zone` and `arrival_time_zone` (IANA), positive capacity, exact nonnegative fare, sales state (`draft`, `open`, `closed`), revision and nullable `first_reserved_at`. Arrival must be later than departure by instant. |
| Trip seat | Trip ID and integer seat number, unique within the trip, numbered 1 through capacity. The row owns the current allocation through either a hold ID or a purchased-seat ID. Both null means available. |

The initial directional routes are Oaxaca → Puebla, Chihuahua → Nuevo León, Baja California Norte → Baja California Sur and Chihuahua → CDMX. Staff supplies schedules, fares, capacity and both endpoint zones. Create inventory in the trip transaction. A route can exist without departures. Public trip discovery shows open, future trips.

Set `first_reserved_at` on the first successful hold in the same transaction as allocation. Protect the trip’s itinerary, both zones, fare and inventory from that point, even after expiry, release or cancellation. Staff can preview drafts, publish a valid draft and close sales. Closure blocks discovery and new holds while preserving checkout for existing valid selections, passenger-name completion before departure, issued tickets and history. Seat release never reopens sales. A stale editor receives a conflict or the first-reservation protection error when protection blocks the edit.

## Inventory and booking records

| Record | Stored data and invariants |
| --- | --- |
| Cart entry | Buyer, trip, confirmed passenger count, revision and state (`open`, `checked_out`). Unique open entry per buyer and trip. A new purchase attempt can start a fresh entry after checkout. |
| Seat hold | Cart entry, trip and seat, fare/currency snapshot, creation and independent expiry instants, state (`held`, `released`, `expired`, `purchased`), and terminal timestamp. Expiry is exactly ten minutes after creation. A terminal hold remains in history. |
| Purchase | Unique source cart entry, buyer and trip, purchase time and no-charge mode. The purchase keeps the original item set and fare snapshots. |
| Purchased seat | Purchase, trip, seat and unique source hold, purchase fare and nullable cancellation time. Counts as allocated from checkout until cancelled, including while a name is outstanding. |
| Issued ticket | UUID, unique purchased-seat ID, passenger name, issue time and nullable cancellation time. An inactive ticket retains its identity and history. A later purchase of the same trip seat can issue a different ticket ID. |
| Idempotency command | Actor, operation, key, canonical request fingerprint and result resource. Booking commands commit with their effects. Results replay through the caller’s authorized projection. |

The cart shows unexpired holds. Confirm count before selection. While the trip is open for sale, a count change may keep existing live holds when the new count is at least their number. A smaller count requires explicit release first. Closure preserves the last confirmed count. A hold acquired below the passenger count occupies only its own seat. A seat selected two minutes later expires two minutes later. The original purchase total is the sum of its item snapshots. Cancellation can change the active seat count while preserving purchase history.

## Integrity and indexes

- Use composite foreign keys to bind carts, holds, purchased items and seat allocations to the same trip and to bind the allocation pointer to the exact seat. A row check enforces that a seat has at most one allocation pointer.
- Use a partial unique index on open carts by buyer and trip, plus unique constraints for source cart per purchase, source hold per purchased seat and purchased seat per ticket. Keep ticket uniqueness scoped to the purchased item so cancelled tickets can coexist with a later sale.
- Use deferred consistency checks for allocation and lifecycle agreement, exact inventory counts and atomic issuance. They validate the final transaction state. An expired hold may still own a stored pointer until request-time reconciliation. Effective availability always uses its deadline.
- Index trip discovery by route, sales state and departure. Index cart and purchase history by buyer and creation, holds by cart and expiry, queue entries by status and submission time, and active claims by reviewer or editor. Claim keys are unique by applicant and staff profile, respectively.

## Booking states

| Action | Result |
| --- | --- |
| Select / deselect | Allocate one free seat to a new hold or clear only the requesting buyer’s specified live hold. |
| Expire | At `databaseNow >= expiresAt` a hold is ineffective. Reads show the seat available. Writes reconcile the specific expired allocation before using it. |
| Checkout | For one open cart, compare the intended hold IDs with its complete live set and confirmed count. If every intended hold is live, owned and still allocated, convert all to purchased seats in one commit. Any mismatch leaves the purchase uncreated. |
| Issue | Require one name per remaining uncancelled purchased seat, then issue those tickets in one commit. A partially cancelled purchase can issue for the remaining seats. An entirely cancelled purchase requires no names. |
| Cancel purchased seat | Before departure, cancel exactly one owned item, invalidate its ticket if issued and clear that item’s current allocation. A repeat returns the cancelled item without touching a replacement allocation. |
| Depart | At the departure instant, checkout, name entry and new cancellations close. An unfinished purchase remains visible as historical and unavailable for issuance. Already-issued tickets remain visible with their recorded status. |

Project purchase status as `passenger_details_required`, `tickets_issued`, `cancelled` or `departed_unissued`, using remaining items, issued tickets and departure. Show cancellation at item level. Pending items carry no issued ticket ID or QR.

## Concurrency protocol

Use PostgreSQL transactions and explicit row locks. For booking commands acquire the command key where applicable, then lock the buyer, catalogue when required, trip, cart and affected holds, seats and purchase records in consistent ID order within each resource type. All inventory and trip changes serialize on the trip row, including catalogue writes that can change the offer and request-time expiry reconciliation. An expiry worker can lock the trip and affected rows without taking a buyer lock. Check database wall time after acquiring locks, before making the decision.

- **Hold.** Verify the cart, ownership, available capacity under its confirmed count, buyer approval, open sales and future departure. Reconcile expired allocation on the chosen seat. A successful hold writes the seat allocation, its deadline, the cart revision and the first-hold marker together.
- **Checkout.** Recover an already committed command before checking old deadlines. Recheck cart revision, exact live hold IDs, count, each deadline and each allocation. An inactive trip with valid holds remains eligible before departure. Commit the purchase, all items, conversions and command result atomically.
- **Issue and cancel.** Serialize against each other and use the post-lock departure cutoff. Issuance checks the exact uncancelled item set. Cancellation clears its own allocation only and invalidates its issued ticket in the same commit. A failed or retried write cannot create partial tickets or clear another allocation.
- **Catalogue.** On the trip lock, check the first-hold marker for structural writes and compare the submitted revision. Take a shared catalogue lock before the trip lock on hold acquisition and trip structure changes. A state label change takes the exclusive side and checks all affected routes for protected trips before saving. Catalogue actions that change sales and booking actions resolve in lock order. Expiry and subsequent release never erase protection.

## Identity records

| Record | Stored data and invariants |
| --- | --- |
| Submission | Applicant ID, attempt, timestamps and state (`uploading`, `pending`, `approved`, `rejected`, `failed`). At most one current upload or pending submission per applicant. Rejected evidence can be corrected through a new submission, preserving the prior decision. |
| File | Submission ID, content metadata and opaque storage reference, version when relevant, storage state and deletion tracking. File readiness requires all expected objects to be durably stored. |
| Review claim | One active row per applicant across submissions, tied to the current pending submission and active reviewer. Its presence projects **In revision**. Concurrent claim requests have one winner. |
| Decision | Submission ID, reviewer and original claim IDs, decision instant, approval or rejection and a buyer-visible reason for rejection or optional approval note. One final decision per submission. |

Collect evidence as part of registration. Pending and rejected applicants can sign in and browse. Approval gates new holds. Staff review and evidence access require the active claim and current staff privileges, including for admins. The applicant and submission association is checked for every decision and download. Finalizing review clears the claim atomically. Staff removal returns the former reviewer’s unfinished reviews to pending. Keep abandoned review reassignment open.

## File lifecycle

1. Record the durable attempt, its command key and staged metadata before sending bytes to private S3. The public registration attempt is separate from authenticated correction commands. Replay may resume the matching attempt and cannot grant account access. Keep storage credentials and raw registration credentials out of command records.
2. Upload outside long database transactions under unique server-generated keys. Record verified content metadata and object versions where applicable. Transition to pending only after all files are durable. A failed or interrupted attempt remains outside the review queue. Reconcile uncertain writes by object identity, prevent late uploads from finalizing a failed attempt and track orphaned content for cleanup.
3. Serve evidence through the authorized backend for the active claimant with no shared caching or public object URLs. Keep evidence, credential material and storage references out of public or staff-directory responses. If an object is unavailable, keep the submission undecided and allow a valid claimant to retry retrieval.

Accept one official ID file in PNG, JPG or PDF, up to 5 MiB (5,242,880 bytes). Validate actual content type and size before making it reviewable. Record the deletion deadline as 30 days after approval or rejection. Deny downloads at the deadline and track deletion, retries and removal of applicable object versions. Review timing, unreviewed-file retention and audit retention remain open.

## Migration and compatibility gaps

Inspect live legacy rows before planning a migration. Reconcile duplicate allocations and directions, ambiguous text dates and fares, missing endpoint zones and passenger names, account collisions and legacy reservation status. Preserve actual history and report unresolved records. At cutover, restrict legacy booking and staff mutations that could bypass the new invariants. Use versioned migrations for the eventual schema. The [verification record](../verification.md) documents earlier foundation evidence.
