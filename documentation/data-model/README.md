# Data-model specification

Status: **proposed v1 design**. Customer behavior follows the [v1 service decisions](../customer-experience/v1-service-decisions.md) and the v1 scope in the [customer stories](../customer-experience/user-stories.md). Staff behavior follows the confirmed [employee](../employee-experience/user-stories.md) and [admin](../admin-experience/user-stories.md) stories. The [verification record](../verification.md) contains historical foundation evidence.

## Reading order

1. [Database model](database.md) for persisted state, exclusivity, transactions and migration boundaries.
2. [Backend contracts](backend-contracts.md) for proposed `/v1` operations, permissions and projections.
3. [Frontend consumption](frontend-consumption.md) for Spanish customer and staff views, recovery and accessible interaction.

## Agreed requirements and traceability

| ID | V1 requirement or open policy | Source stories | Technical design | Proposed scenarios |
| --- | --- | --- | --- | --- |
| DM-01 | Database-driven directional routes and public discovery of open trips | DEC-01–02 · CUS-001, CUS-006 · EMP-006 | [Catalogue](database.md#catalogue-and-trips) · [Discovery](frontend-consumption.md#discovery) | V-01, V-02 |
| DM-02 | Staff configures final fare, numbered inventory and separate endpoint zones. The first hold protects these terms. | DEC-02–03, DEC-06, DEC-18 · EMP-007–013 · ADM-012–013 | [Catalogue operations](backend-contracts.md#catalogue-operations) | V-03, V-17, V-19 |
| DM-03 | Checkout covers one trip. Purchasers can buy for others and supply names after purchase. | DEC-05, DEC-08–09 · CUS-014, CUS-032, CUS-040–044 | [Booking records](database.md#inventory-and-booking-records) · [Recovery](frontend-consumption.md#confirmation-and-recovery) | V-04, V-09, V-27 |
| DM-04 | One ten-minute hold per selected seat, independent expiry and release, confirmed passenger count | DEC-04, DEC-06 · CUS-015–019 | [Selection](frontend-consumption.md#selection-and-reservation) | V-05–08, V-18 |
| DM-05 | Exclusive per-trip seat allocation, exact checkout set and safe command retries | DEC-04, DEC-08 · CUS-038–039 | [Concurrency](database.md#concurrency-protocol) · [Idempotency](backend-contracts.md#idempotency) | V-05–10 |
| DM-06 | No-charge purchases survive hold expiry. Tickets issue after names. Individual cancellation closes at departure. | DEC-08–09, DEC-13 · CUS-040–044, CUS-057, CUS-060–061 | [Booking states](database.md#booking-states) · [Booking operations](backend-contracts.md#booking-operations) | V-04, V-09–10, V-20–21, V-28 |
| DM-07 | Identity evidence at registration, manual review, correction and approval before holds | DEC-07, DEC-10 · CUS-026–031 · EMP-001–005 · ADM-011 | [Identity records](database.md#identity-records) · [Identity operations](backend-contracts.md#identity-operations) | V-11, V-13–14, V-22 |
| DM-08 | Private evidence storage and recoverable uploads. Accept one official ID in PNG, JPG or PDF up to 5 MiB. Review timing remains open. | DEC-07 · CUS-027–029 · EMP-002 | [File lifecycle](database.md#file-lifecycle) | V-12–14 |
| DM-09 | Identity file retention for 30 days after review, with download cutoff and cleanup | DEC-17 · CUS-030 | [File lifecycle](database.md#file-lifecycle) | V-15 |
| DM-10 | Seven-day sessions, private account and cart recovery, server-owned pricing and authorization | DEC-01, DEC-03, DEC-10 · CUS-019–025, CUS-063 | [Sessions](backend-contracts.md#accounts-and-sessions) · [Data boundaries](frontend-consumption.md#data-boundaries) | V-03, V-11, V-16, V-18 |
| DM-11 | Admin staff management, exclusive profile edit, immediate privilege enforcement, active admin continuity and review release on removal | ADM-001–010 | [Staff records](database.md#accounts-and-staff) · [Staff operations](backend-contracts.md#staff-management-operations) | V-22–25 |
| DM-12 | Spanish interaction, status, in-system notifications, accessible help and recovery. | DEC-10, DEC-12, DEC-15 · CUS-069–076 | [Accessible feedback](frontend-consumption.md#accessible-feedback-and-recovery) | V-11, V-18, V-26 |
| DM-13 | Customer profile edits and confirmed self-service account deletion | DEC-19 · CUS-024 | [Account contracts](backend-contracts.md#accounts-and-sessions) | V-29 |

## Design defaults and open decisions

UUIDs, UTC API instants, exact MXN amounts, private S3 storage and per-trip serialization are proposed technical choices. The trip retains the IANA zone for each endpoint. Search-date boundaries use the explicitly labeled search zone. Catalogue changes appear on the next successful read.

Review timing, unreviewed-file retention, audit retention and the treatment of history on account deletion need product decisions. Password reset is unavailable in v1. Staff credential delivery, additional duplicate matching rules, and recovery of abandoned reviewer or profile-edit claims remain open. The customer stories preserve wider discovery, including payment, refunds, boarding, assistance and case management, with their v1 scope marked there.

## Proposed verification scenarios

These are future acceptance checks. Use independent real PostgreSQL connections for race scenarios.

| ID | Exercise | Expected result |
| --- | --- | --- |
| V-01 | Add a database route and an open trip, then refresh anonymously. | A new route and open trip appear without a frontend build. Routes with zero departures show an empty result. |
| V-02 | Attempt a duplicate direction, create its reverse and preview a draft trip. | The duplicate identifies the existing route, the reverse is distinct, and only staff can preview the draft. |
| V-03 | Submit invalid count, another trip’s seat or client-supplied owner, fare or expiry. | The API rejects invalid inputs. Count, fare and ownership are validated on the server. |
| V-04 | Buy for others and return after the original hold deadlines. | A durable no-charge purchase appears under passenger details required. Enter names to issue one ticket per remaining seat. |
| V-05 | Have two eligible buyers select the same seat concurrently. | Exactly one hold wins. The other sees a conflict and updated availability. |
| V-06 | Select a second seat two minutes after the first. | Its deadline is two minutes later. Releasing the first leaves the second’s deadline intact. |
| V-07 | Let one hold expire with the cleanup worker stopped and attempt checkout. | No purchase is made with the incomplete set. Other live holds remain usable and another buyer can acquire the expired seat. |
| V-08 | Delay checkout on a database lock until a hold deadline passes, or race checkout with release. | The post-lock clock and allocation decide. No partial or contradictory result can commit. |
| V-09 | Lose the successful checkout response, retry with the same key and try again with another key. | Recover the existing purchase without duplicating items or charging. The original cart can produce only one purchase. |
| V-10 | Repeat an uncertain name submission and interrupt issuance during a write. | At most one ticket per item. Failure rolls back all issuance changes. |
| V-11 | Register, sign in while pending, get rejected, submit a correction and obtain approval. | Browse throughout, see the review outcome in the system, and acquire holds only after approval. |
| V-12 | Submit missing, oversized, unsupported and valid evidence. | Invalid evidence never becomes reviewable. Valid evidence is pending only after durable receipt. |
| V-13 | Fail part of the storage write or database finalization, then retry. | An incomplete attempt cannot be reviewed. Recovery reuses the same attempt and reconciles orphaned content. |
| V-14 | Request another buyer’s records, try to open evidence without the active claim and race two claimants for the same applicant. | Private records stay private. The winning claimant can open evidence and decide. Others see the in-revision state. |
| V-15 | Reach the 30-day post-review cutoff and fail deletion of a versioned object. | Downloads stop at cutoff. Failed deletion is tracked and retried. Only confirmed content removal is marked deleted. |
| V-16 | Inspect projections and submit cookie-authenticated writes without CSRF protection. | Sensitive fields and other buyers’ data stay private. Unsafe requests fail without authorized CSRF proof. |
| V-17 | Race a catalogue edit with the first hold, try to rename a state on the resulting protected itinerary, and close sales with live holds or purchases. | Protected edits fail. Closure blocks discovery and new holds, honors valid checkout and retains existing purchases and history. |
| V-18 | Reopen the cart after session expiry and recover a timed-out operation in another tab. | Only live holds are recovered. The server state replaces stale UI assumptions, without a duplicate purchase. |
| V-19 | Preview an overnight trip with different endpoint zones, then submit a schedule whose arrival instant is earlier. | Both local dates and zones are displayed, and invalid instant ordering is rejected. |
| V-20 | Cancel one issued ticket and one pending purchased seat before departure. Resell one released seat. | Only the respective seats are released. The cancelled QR identifies an invalid ticket. The new ticket has a distinct ID. |
| V-21 | Attempt checkout, issuance and cancellation immediately before and at the departure instant. | The post-lock cutoff closes all three operations at departure. An unfinished purchase remains readable in history. |
| V-22 | Remove a reviewer with unfinished claims and a completed decision. Try using the old session. | The queue regains the unfinished claims, past work remains attributable, and the existing session loses staff access. |
| V-23 | Open the same staff profile concurrently, then save or cancel the winning claim and retry from a stale view. | One editor wins. Release permits a fresh claim. Older claims cannot submit. |
| V-24 | Have the last two active admins concurrently remove or demote one another, and attempt self-directed changes. | At most one competing action commits. Self-directed role changes and removal are forbidden. |
| V-25 | Create or find a possible duplicate, preview an access change, then promote and demote using existing sessions. | Profiles are distinguishable. Abandoning a preview preserves state. Staff administration changes immediately with the live role. |
| V-26 | Use the customer and staff workflows on narrow screens with touch, keyboard and assistive technology, then simulate an API failure. | Help remains operable, essential terms are visible, and loading, empty, conflict and failure states have distinct feedback. |
| V-27 | Hold seats for two trips and check out one. Try including a hold from the other trip. | Checkout affects only its trip. Other live holds stay in the cart and a cross-trip selection cannot be purchased. |
| V-28 | Race name submission with cancellation of one pending seat. | If cancellation wins, stale names produce a conflict and can be resubmitted for remaining seats. If issuance wins, cancellation invalidates only the affected ticket and releases its seat. |
| V-29 | Edit the four customer profile fields. Cancel account deletion, then confirm it. | Cancel preserves the account. Confirm removes access in all sessions. Another user cannot edit or delete the account. |
