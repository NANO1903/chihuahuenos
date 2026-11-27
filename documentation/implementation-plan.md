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

The [data-model documentation](data-model/README.md) specifies the target database, backend contracts and frontend consumption. These documents settle directional state routes, per-trip numbered seats, group purchase, ten-minute atomic holds, confirmation without charging, and mandatory buyer identity approval. They do not implement these capabilities.

1. Authentication/permissions: implement stable user identity, safe token/response fields, ownership checks and staff permissions; address inherited access weaknesses.
2. Data model/catalog: inspect existing rows and resolve migration ambiguities, then implement reviewed migrations, route/state catalogs and per-trip inventory. Initial route labels are agreed; actual schedules, prices, capacities and display zones remain staff input.
3. Required identity verification: implement private S3 storage, manual review, upload recovery and post-review deletion. Resolve pending-file/audit retention policies before production. Approval must be available before reservation acceptance.
4. Reservations/confirmation: implement the specified allocation/expiry/idempotency protocol and test competing requests against PostgreSQL. Confirm without charging; disable or adapt legacy mutations that could bypass invariants.
5. Next purchasing UI: implement dynamic catalog consumption, identity gating, group reservation, passenger names, recovery, conflicts and expired holds using the agreed contracts.

Payment, confirmed-ticket cancellation, terminals/stops, fleet/seat layouts and approval renewal are future specifications. No migration, service startup, S3 setup or dependency installation is part of the documentation increment.

Every increment requires specification, implementation, meaningful verification, documentation, and Conventional Commits. Future business decisions are not silently made in the foundation.
