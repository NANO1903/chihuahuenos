# Project specification and increment 1 baseline

## Evidence and status

This specification distinguishes user-requested target behavior from inspected code. Before increment 1, the repository had Nest authentication, routes, trips, tickets, and seat-reservation CRUD, an import of a missing AWS module, PostgreSQL-only Compose, and no source behavior tests. Increment 1 restored startup and added the foundation tests recorded in [verification](verification.md).

The [data-model specification](data-model/README.md) defines the proposed v1 design in database → backend → frontend order. Its schema, `/v1` contracts and business workflows await implementation and verification.

## Product requirements for later increments

- R-01: Load routes dynamically from the database, initially Oaxaca → Puebla, Chihuahua → Nuevo León, Baja California Norte → Baja California Sur, and Chihuahua → CDMX, with future additions requiring no frontend edit. Routes are direct and directional between states; reverse routes require separate records. Schedules, fares, capacities and trip time zones are staff-supplied, not inferred.
- R-02: Each successful seat selection creates an exclusive ten-minute hold with independent expiry and release. Checkout requires the complete live selection for one trip. Separate departure and arrival zones govern local display.
- R-03: First-version checkout creates a durable purchase without charging. Names follow checkout and tickets issue once all remaining seats have a name. The purchaser can cancel an individual seat or ticket before departure.
- R-04: Collect identity evidence during registration and require manual approval before acquiring holds. An employee or admin claims the applicant exclusively before review. Require one official ID in PNG, JPG or PDF up to 5 MiB, retained for 30 days after approval or rejection. Review timing and retention of unreviewed files and audit records remain open. See the [identity lifecycle](data-model/database.md#file-lifecycle).
- R-05: Use Nest, Next 14, and one Docker Compose stack.

## Foundation acceptance

| ID | Required behavior |
| --- | --- |
| F-01 | Work on `dev`, preserving initial history, using local Conventional Commits without pushing or merging. |
| F-02 | Root backend and `frontend/` use one pinned pnpm workspace and lockfile; frozen installation leaves it unchanged. |
| F-03 | Validated environment configuration supplies database/JWT settings without embedded credentials; JWT has one registration. |
| F-04 | Public `GET /health` queries `SELECT 1`: HTTP 200/up or 503/down, without internal error details. |
| F-05 | Spanish Chihuahueños shell announces upcoming purchasing without fictitious purchase actions. |
| F-06 | Compose builds PostgreSQL/API/web, uses readiness dependencies, and publishes only on localhost. |
| F-07 | A new project-owned named database volume survives restart; unrelated resources remain untouched. |

## Boundaries

Keep existing business API contracts in this increment. Inherited authorization weaknesses, token payloads, reservation cardinality, text-typed amounts/dates, unawaited writes, and absent seat exclusivity are subsequent work, not solved claims. The stack is local development only.

The v1 documentation describes proposed `/v1` operations alongside inherited CRUD. It covers independent hold release, individual purchased-seat cancellation and staff workflows. The [customer decision register](customer-experience/v1-service-decisions.md) records deferred services, including payment processing and boarding operations. See [requirement traceability and proposed scenarios](data-model/README.md#agreed-requirements-and-traceability).

Documentation is English; UI is Spanish. Targets: Node 22, Nest 11, Next 14.2.x/React 18, PostgreSQL 14. Schema synchronization is explicit local behavior; migrations belong to the data-model increment.
