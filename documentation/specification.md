# Project specification and increment 1 baseline

## Evidence and status

This specification distinguishes user-requested target behavior from inspected code. Before increment 1, the repository had Nest authentication, routes, trips, tickets, and seat-reservation CRUD, an import of a missing AWS module, PostgreSQL-only Compose, and no source behavior tests. Increment 1 restored startup and added the foundation tests recorded in [verification](verification.md).

The [data-model specification](data-model/README.md), agreed on 2026-11-27, defines the next target in database → backend → frontend order. It is documentation only; its schema, `/v1` contracts, concurrency guarantees and identity workflow are not implemented.

## Product requirements for later increments

- R-01: Load routes dynamically from the database, initially Oaxaca → Puebla, Chihuahua → Nuevo León, Baja California Norte → Baja California Sur, and Chihuahua → CDMX, with future additions requiring no frontend edit. Routes are direct and directional between states; reverse routes require separate records. Schedules, fares, capacities and trip time zones are staff-supplied, not inferred.
- R-02: A selected seat/ticket must not simultaneously be reserved or confirmed by another customer for the same trip. Group holds acquire all requested numbered seats or none for ten minutes, with no automatic renewal. Each ticket records a passenger name; the buyer need not travel. Existing CRUD does not provide these guarantees.
- R-03: First-version purchases confirm tickets without a payment provider or charge.
- R-04: Identity verification is required before the buyer can reserve. Staff manually reviews one or two JPG/PNG/PDF files, each at most 5 MiB, stored in private S3. Files are due for deletion thirty days after approval/rejection; decision history remains. This supersedes the earlier bonus designation. See [identity lifecycle](data-model/database.md#file-lifecycle) for failure recovery and outstanding retention policy decisions.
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

The subsequent documentation increment changes only Markdown. Proposed `/v1` operations are separate from inherited CRUD. Releasing an unconfirmed hold is included; payment, cancellation of confirmed tickets, fleet management and intermediate stops are excluded from the initial target model. See [requirement traceability and proposed scenarios](data-model/README.md#agreed-requirements-and-traceability).

Documentation is English; UI is Spanish. Targets: Node 22, Nest 11, Next 14.2.x/React 18, PostgreSQL 14. Schema synchronization is explicit local behavior; migrations belong to the data-model increment.
