# Data-model specification

Status: **proposed; not implemented**. Decisions agreed on 2026-11-27. This is a prospective specification following the executable foundation, not a claim that the inherited implementation already satisfies it. All paths below belong to this repository.

## Reading order

1. [Database model](database.md): persisted data, constraints, state transitions, concurrency, identity-file lifecycle, and migration gaps.
2. [Backend contracts](backend-contracts.md): proposed `/v1` operations and public/private data projections.
3. [Frontend consumption](frontend-consumption.md): dynamic discovery, selection, reservation, confirmation, and verification states.

The [project specification](../specification.md), [incremental roadmap](../implementation-plan.md), and [foundation verification](../verification.md) remain the context. Only Markdown is changed by this documentation increment. No schema, endpoint, interface, infrastructure, or dependency is implemented here.

## Agreed requirements and traceability

| ID | Target requirement | Database | Backend | Frontend | Proposed scenarios |
| --- | --- | --- | --- | --- | --- |
| DM-01 | Routes come from the database; four initial directional routes; future additions require no frontend edit | [Catalog](database.md#catalog-and-trips) | [Catalog operations](backend-contracts.md#catalog-operations) | [Discovery](frontend-consumption.md#discovery) | V-01, V-02 |
| DM-02 | Direct state-to-state trips with numbered seats per trip; no fleet or intermediate stops | [Inventory](database.md#inventory-and-booking-records) | [Catalog operations](backend-contracts.md#catalog-operations) | [Selection](frontend-consumption.md#selection-and-reservation) | V-02, V-03 |
| DM-03 | Group purchase; buyer may not travel; one passenger name per ticket | [Booking records](database.md#inventory-and-booking-records) | [Booking operations](backend-contracts.md#booking-operations) | [Confirmation](frontend-consumption.md#confirmation-and-recovery) | V-04, V-09 |
| DM-04 | All-or-nothing seat hold for ten minutes, without automatic renewal | [Concurrency](database.md#concurrency-protocol) | [Booking operations](backend-contracts.md#booking-operations) | [Reservation](frontend-consumption.md#selection-and-reservation) | V-05, V-06, V-07 |
| DM-05 | Exclusive allocation across holds and tickets, including retries | [Concurrency](database.md#concurrency-protocol) | [Idempotency](backend-contracts.md#idempotency) | [Recovery](frontend-consumption.md#confirmation-and-recovery) | V-05 through V-10 |
| DM-06 | Confirm without charging; release holds; no cancellation of confirmed tickets yet | [States](database.md#booking-states) | [Booking operations](backend-contracts.md#booking-operations) | [Confirmation](frontend-consumption.md#confirmation-and-recovery) | V-07, V-09, V-10 |
| DM-07 | Buyer identity must be approved before acquiring a hold; manual staff review | [Identity](database.md#identity-records) | [Identity operations](backend-contracts.md#identity-operations) | [Identity](frontend-consumption.md#identity-verification) | V-11, V-12, V-14 |
| DM-08 | One or two JPG/PNG/PDF files, each at most 5 MiB, stored privately in S3 | [File lifecycle](database.md#file-lifecycle) | [Identity operations](backend-contracts.md#identity-operations) | [Identity](frontend-consumption.md#identity-verification) | V-12, V-13, V-14 |
| DM-09 | Delete file content thirty days after review; preserve decision and audit metadata | [Retention](database.md#file-lifecycle) | [Downloads](backend-contracts.md#identity-operations) | [Identity](frontend-consumption.md#identity-verification) | V-15 |
| DM-10 | Server controls ownership, prices and expiry; minimize disclosed data | [Constraints](database.md#integrity-and-indexes) | [Access and errors](backend-contracts.md#access-and-errors) | [Data boundaries](frontend-consumption.md#data-boundaries) | V-03, V-09, V-14, V-16 |

## Design defaults

These are proposed engineering defaults, not facts about current code: UUID identifiers; exact MXN amounts; UTC API instants plus an explicitly supplied trip display time zone; passenger full name only; normalized roles; conservative serialization of booking writes within a trip; immutable sold tickets. Availability can be stale on arrival and never grants ownership.

Operational design defaults are also proposals: one-hour recovery deadline for incomplete uploads, fifteen-minute retries for failed content deletion, paginated lists with 20 default/100 maximum items, and an explicitly labeled America/Mexico_City zone for date searches before a trip is selected. None is an existing service-level guarantee or an inferred travel schedule. Future implementation must validate these defaults operationally.

State names preserve the requested labels, including “Baja California Norte” and “CDMX”; no external geographic codes are inferred. States are endpoints in this version, not terminals or boarding addresses. Actual schedules, fares, capacities and trip time zones must be supplied by authorized staff, not seeded with invented values.

The approval remains valid after document deletion. Approval revocation/renewal, pending-document retention, retention of audit/purchase personal data, passenger age rules, cancellations, refunds, payment, fleet, stops and boarding operations require later product decisions. Their absence must not be presented as production readiness. Identity is a required feature, no longer a bonus.

## Proposed verification scenarios

**None of the following scenarios has been executed in this increment.** They are acceptance requirements for future implementation, not tests added to the repository. Concurrency cases require separate real PostgreSQL connections and synchronized competing requests; mocked repositories alone cannot establish exclusivity.

| ID | Setup and action | Required observation |
| --- | --- | --- |
| V-01 | Staff adds a new active route; reload the catalog | Backend and frontend show it without a build or source edit; no fabricated departures appear. |
| V-02 | Add the same directed route twice; add its reverse; request an inactive route | Duplicate direction rejected; reverse is separate; inactive route is absent from public discovery. |
| V-03 | Supply unknown/duplicate seat IDs, seats from another trip, invented price/owner/expiry, or a departed trip | Invalid input is rejected with no allocation; actor and financial/time fields remain server-owned. |
| V-04 | Buyer reserves multiple seats, assigns different names, and does not travel | One confirmation, one ticket per seat, immutable names and price snapshots; no passenger user accounts required. |
| V-05 | Two verified buyers simultaneously request the same free seat | Exactly one hold succeeds; other gets conflict; only one authoritative allocation exists. |
| V-06 | Concurrent requests overlap on one seat but each includes additional seats | One overlapping request wins; loser holds none of its requested seats. Disjoint trips can proceed independently. |
| V-07 | Hold passes its deadline with the expiry worker stopped; retry acquisition; race release with confirm | Expired seats become claimable through the transactional path. Release/confirm serialize; neither creates both a released hold and a ticket. |
| V-08 | Confirmation waits for a database lock until after expiry; another buyer attempts acquisition | Time is checked after locks; stale transaction-start time cannot authorize confirmation. Exactly one resulting ownership state. |
| V-09 | Send duplicate confirmation requests, lose the successful response, retry with same and different keys | At most one confirmation and one ticket per seat; same command recovers its resource; altered command conflicts. No charge occurs. |
| V-10 | Retry creation after its hold expired; retry release after expiration/confirmation; force rollback during ticket creation | No renewed hold under the old key; terminal states preserved; rollback leaves no partial tickets or sold-seat state. |
| V-11 | Buyer has no submission, uploading, pending, rejected, failed, or approved submission | Only approved identity permits a new hold. Other users cannot supply that approval as their own. |
| V-12 | Submit 0/3 files, oversized content, misleading MIME, corrupt files; then submit valid files | Invalid request cannot become reviewable. Valid one/two-file request enters pending only when every object is durably recorded. |
| V-13 | Fail second S3 upload, fail database finalization, or crash after object creation; retry | No incomplete approval; deterministic object keys permit reconciliation/cleanup; retry key does not create a second submission. |
| V-14 | Access another buyer's records/files; self-review; race approve and reject | Ownership violations hidden as 404, self-review forbidden; only one immutable review decision; public payloads contain no identity or buyer details. |
| V-15 | Reach deletion deadline; fail S3 deletion; include a versioned object | Downloads stop at deadline. Failed deletion stays observable and retries; metadata marks deleted only after content/version removal is confirmed. Decision remains available. |
| V-16 | Inspect public routes/trips/seats and private account/booking responses; use cookie-authenticated write without CSRF protection | No hashes, tokens, S3 keys, other buyers or internal relations leak; unsafe cookie-authenticated write is rejected. |
| V-17 | Change schedule/capacity/fare after first reservation; deactivate route with a live hold | Structural edit rejected; new holds blocked by inactivity; already-held seats remain confirmable until expiry/departure. |
| V-18 | Open two tabs, refresh a live hold, hide tab past expiry, and recover after network failure | Server state replaces local guesses; same idempotency key is reused for the unresolved action; no false purchase success. |

V-17 supports DM-02/04/06; V-18 supports DM-04/05/10. A future release must also validate migration reconciliation and ensure legacy writes cannot bypass this model.
