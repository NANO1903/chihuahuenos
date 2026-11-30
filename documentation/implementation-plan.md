# Incremental implementation plan

## Foundation commits

1. `docs(spec): define project baseline and incremental roadmap`
2. `build(pnpm): configure shared backend and frontend workspace`
3. `fix(api): restore startup and centralize runtime configuration`
4. `feat(web): add Next 14 application shell`
5. `build(docker): orchestrate web api and postgres`

Work remains inside this repository on `dev`. Include related tests and documentation with changes. Do not push, merge, or modify sibling projects.

The root backend and `frontend/` share one lockfile. Backend compilation excludes frontend files. Docker builds use the workspace root context and separate runtime artifacts. Database readiness gates API startup; API readiness gates web startup. Health checks query the database rather than only process liveness.

Environment configuration supplies DB connection, JWT secret, CORS, API port, and local schema synchronization. The setup script generates local secrets only when `.env` is absent. Remove the nonexistent AWS import until an actual upload feature exists; consolidate JWT without redesigning business endpoints.

## Later increments — not implemented here

The [data-model documentation](data-model/README.md) describes the proposed v1 database, backend contracts and frontend consumption, with traceability to customer, employee and admin requirements.

1. Authentication and staff access. Implement stable user identity, safe session and response fields, ownership checks and current staff permissions. Implement the staff directory, profile-edit claims and serialized privilege changes. Include customer profile editing and confirmed self-service deletion. Account recovery is unavailable in v1. Staff credential delivery remains open.
2. Data model and catalogue. Inspect existing rows and resolve migration ambiguities. Implement migrations, directional routes, two endpoint zones, trip previews, numbered inventory and first-hold protection.
3. Registration identity review. Implement official ID validation, 30-day post-review file retention, private evidence storage, upload recovery, exclusive applicant claims, reviewer removal handling and manual decisions. Gate new holds on approval.
4. Booking and ticketing. Implement independent seat holds, atomic per-trip checkout without charging, names and ticket issuance after purchase, and per-seat cancellation before departure. Exercise retry and race scenarios on PostgreSQL. Route legacy mutations through the new invariants or retire them at cutover.
5. Next customer and staff UI. Implement Spanish discovery, account recovery of live cart selections, pending purchase completion, trip history, accessible feedback and staff workflows using the proposed contracts.

See the [v1 service decisions](customer-experience/v1-service-decisions.md) for deferred services and open policies. This roadmap describes future implementation and verification.

Every increment requires specification, implementation, meaningful verification, documentation, and Conventional Commits. Future business decisions are not silently made in the foundation.
