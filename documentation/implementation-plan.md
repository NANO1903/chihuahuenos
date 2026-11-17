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

1. Authentication/permissions: agree ownership and employee/admin operations; address inherited access/token weaknesses.
2. Routes/trips: agree schedule, capacity, fare, time-zone, and direction rules; implement types, migrations, and initial routes.
3. Reservations/confirmation: agree seat model, hold duration, expiry/release and retries; enforce exclusivity in PostgreSQL and test concurrent requests. Confirm without charging.
4. Next purchasing UI: implement the agreed flow, conflicts, and expired holds.
5. Identity bonus: agree file constraints and verification/storage lifecycle before uploads.

Every increment requires specification, implementation, meaningful verification, documentation, and Conventional Commits. Future business decisions are not silently made in the foundation.
