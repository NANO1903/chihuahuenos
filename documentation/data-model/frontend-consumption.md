# Frontend data consumption

Status: **proposed**. These flows use the [v1 backend contracts](backend-contracts.md). The current [Spanish home page](../../frontend/app/page.tsx) presents a coming-soon screen and a local list of routes. The target catalogue comes from the API.

## Data boundaries

| Layer | Responsibility |
| --- | --- |
| PostgreSQL and Nest | Catalogue, live allocations, checkout, identity and staff permissions, ticket validity and database-time cutoffs. |
| Next server | Public rendering and optional authenticated forwarding with the caller’s session, command key and CSRF protection. Prevent shared caching of private data. |
| Browser | Filters, form inputs, display timers, accessibility feedback and recovery references. Resolve uncertain outcomes through API reads or matching command replays. |

Use server IDs and projections throughout. Keep credentials, evidence bytes and profile or passenger drafts out of persistent browser storage. A session-scoped recovery reference may contain resource IDs, command keys and non-personal checkout inputs. Keep name inputs in memory until resolved or abandoned. On reload, recover the purchase before asking the buyer to re-enter names. Refresh private data on sign-in or account change and clear private views and recovery references on logout. Write user-facing copy in Spanish.

## Discovery

- Request states, directional routes and open, future trips through `GET /states`, `GET /routes` and `GET /trips`. Use returned IDs and retain filters when following a cursor. Distinguish loading, empty catalogue, no open departures, failed requests and loaded results. An existing route may have zero departures.
- Use explicit instants for date filter boundaries. Label the search-date zone if it differs from a selected journey’s origin zone. The initial search-date default can use `America/Mexico_City` as a labeled technical default. Format each trip’s departure in `departureTimeZone` and arrival in `arrivalTimeZone`, showing both local dates and zone labels. Compute duration from the instants. Highlight next-day arrival where applicable.
- Show the final MXN fare per passenger, then the party total from the cart. Seat choice does not add fees. Handle a trip that becomes unavailable between views by refreshing and returning to discovery. Private trip history comes from the purchaser’s own records.

## Accounts and registration

- Allow anonymous catalogue browsing. **Comprar boletos** and **Mi cuenta** prompt for login through `POST /session`. After sign-in, return the buyer to their intended task and load `GET /me` and `GET /me/cart`. Explain the seven-day session where relevant. On 401, preserve the task and recover its current state after signing back in. Sign out through `DELETE /session`.
- Submit credentials and evidence together via `POST /registrations`, using a retained registration command key for the same submission. Distinguish **Enviando**, **Pendiente de revisión**, **Aprobada**, **Rechazada** and a failed upload. Show a durable server acknowledgement before saying evidence is ready for review. After an uncertain upload, recover the server state. Ask for file re-selection if a retry needs the same bytes.
- **Mi información** shows own details, identity state and submission history from `GET /me/identity-submissions`. A rejection shows its reason and a correction action using `POST /me/identity-submissions`. Pending or rejected buyers can sign in and browse. Explain approval before offering seat selection. Use in-system status and notices for all outcomes.
- Password reset and account recovery are unavailable in v1. Explain that registration and corrections require one official ID in PNG, JPG or PDF, up to 5 MiB, retained for 30 days after approval or rejection.
- In **Mi información**, allow editing **Nombre**, **Domicilio**, **Teléfono** and **Foto de perfil**. Offer **Eliminar mi cuenta** at any time. Open a confirmation modal from the profile page, keep the account intact on cancel, and submit deletion only after confirmation. Show failure with a retry. After success clear private client state and return to the public site.

## Selection and reservation

| UI state | Interaction and feedback |
| --- | --- |
| Confirm passenger count | Save it with `PUT /me/cart/trips/:tripId` before offering seat selection. Show per-person fare and confirmed count. A count lower than the live holds requires releasing seats first. |
| Choose a numbered seat | Read `GET /trips/:tripId/seats`. Distinguish available, own hold, unavailable to this buyer and purchased using text as well as visual styling. Support nonadjacent choices. Each selection sends one `POST /me/cart/:cartId/holds` with its own key. Show pending state until the server confirms. |
| Hold accepted | Show **Apartado** and a per-seat deadline from the hold response. Merge the caller’s own hold state with the public availability view. Refresh availability in the open seat picker and on re-entry, reconnection and after mutations. |
| Conflict or expiry | On `SEAT_UNAVAILABLE`, restore availability from the server and invite a new selection. At one seat’s expiry, refresh that hold and the cart, keeping other live holds. Reuse the same key during an uncertain selection. A new selection uses a new key. |
| Deselect | Call the hold’s release operation. Confirm which seat will be released and refresh only after learning the result. If already purchased, recover the purchase. |
| Trip closes | Remove it from discovery and stop offering new holds and count changes. Keep its live holds in **Mi carrito** and show whether they still cover the full confirmed count for checkout. |

Estimate timers from `expiresAt` and `serverNow`, adjusted by elapsed time. Refresh on focus and at the displayed deadline. Provide accessible expiry warnings for each affected seat. The server decides eligibility. A cart can show several trips, each with its own count, held seats and checkout action.

## Confirmation and recovery

1. In **Mi carrito**, show the trip, final per-passenger fare, party total, all selected live seats and each deadline. Enable **Ir a pagar** while the trip has its complete confirmed seat count and departure is still ahead, using the latest server time. Explain visibly that the action completes a purchase without charging.
2. Submit the displayed cart revision and exact live hold IDs to the checkout operation with one retained key. Show **Compra realizada** only after receiving or recovering the Purchase resource. For a stale, expired or incomplete set, reload the cart, identify affected seats and keep other live holds. For an uncertain response, retry the same command or recover the purchase from **Mis boletos** before starting a new purchase.
3. List a completed purchase without names under **Faltan los datos de pasajeros** in **Mis boletos**. Opening the purchase restores the remaining seats. Collect one name per remaining purchased seat and send the complete set once to the issuance operation. If cancellation elsewhere changes the set, reload and retain valid in-memory entries for remaining seats. Display the purchase overview immediately after confirmed issuance. No reserved-seat countdown applies to completed purchases.
4. Show each issued ticket’s ID, passenger name, seat, origin, destination, local travel dates and times, and QR encoding the ticket ID. Allow the purchaser to provide each issued ticket to its passenger without sharing account access. Show pending items without a ticket or QR. Label cancelled tickets clearly and remove their boarding presentation.
5. Before departure, show **Cancelar asiento** on each remaining purchased seat or issued ticket. Identify the affected seat and explain the effect before the purchaser confirms. Call the item cancellation operation, then refresh the purchase and status. All other items remain visible. At departure, disable name entry and cancellation using the server cutoff. Keep purchases with missing names in history with an explicit departure state. Source upcoming departures and history in **Mis viajes** from `GET /me/trips`.

## Staff data flows

- **Catálogo.** Pick real state and route IDs. If a direction already exists, allow opening that staff-visible route. Show draft, open and closed trips, including multiple departures on a route. Preview the departure, arrival, both local dates and zones, fare basis and numbered seats before publishing. Trip forms send explicit endpoint instants, zones and the loaded revision. If a colleague’s edit or first hold wins the race, show the current state and reason. Before **Cerrar ventas**, show which departure is affected and explain what happens to new buyers, live holds and purchases.
- **Revisión de registros.** Load queue summaries and separate completed decisions from pending and **En revisión** work. Distinguish an empty queue from a failed request. Opening a pending application acquires its claim. Show the current submission, applicant and evidence through claim-scoped requests. If a colleague holds it, show **En revisión** with review actions unavailable. If a download fails, offer retry and keep the review undecided. Require a reason for rejection and refresh after the decision or claim loss. Identify corrected submissions separately.
- **Personal.** Show searchable profiles with current roles, activation and edit state. Let admins create a profile and inspect a possible duplicate before continuing. Opening an editor acquires an exclusive claim. If another admin holds it, show **En edición** and disable submission from the old view. On successful save or explicit cancel, release the editor and refresh the profile. Show the target, current and resulting authority, and effect on pending reviews before applying promotion, demotion or removal. Staff actions rely on current server privileges. After a permission failure refresh the account and remove controls the active authority no longer grants.

## Accessible feedback and recovery

Use semantic controls, clear labels, visible keyboard focus and status announcements. Make contextual help operable by keyboard, click and touch. Keep price, commitments and deadlines visible outside tooltips. Keep checkout and staff forms usable on narrow screens and at larger text sizes. Distinguish empty, loading, validation and service-failure states. Use stable error codes to present Spanish messages and a specific next action. A retryable write error calls for state recovery or a same-key retry where defined, with bounded backoff. See the [proposed acceptance cases](README.md#proposed-verification-scenarios).
