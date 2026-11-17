# Increment 1 specification

## Evidence and status

This specification distinguishes user-requested target behavior from the inspected initial code. The initial repository has Nest authentication, routes, trips, tickets, and seat-reservation CRUD. `AppModule` imports a missing AWS module; Compose initially starts only PostgreSQL. There are no source behavior tests. Results are recorded separately in [verification](verification.md).

## Product requirements for later increments

- R-01: Support Oaxaca → Puebla, Chihuahua → Nuevo León, Baja California Norte → Baja California Sur, and Chihuahua → CDMX, with future route additions. Reverse routes, schedules, fares, and capacities are not inferred.
- R-02: A selected seat/ticket must not simultaneously be reserved or purchased by another customer for the same trip. Existing CRUD does not provide this guarantee.
- R-03: First-version purchases confirm tickets without a payment provider or charge.
- R-04: Identity-file submission is a later bonus. File rules, review, storage, and retention remain unspecified.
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

Documentation is English; UI is Spanish. Targets: Node 22, Nest 11, Next 14.2.x/React 18, PostgreSQL 14. Schema synchronization is explicit local behavior; migrations belong to the data-model increment.
