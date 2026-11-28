# Chihuahueños

Start with the [agent quick reference](documentation/QUICK_REFERENCE.md) to locate requirements, source code, configuration and verification evidence.

Ticket-purchasing project for Chihuahueños S.A. de C.V. Nest lives at the repository root and Next 14 in `frontend/`. Both use **pnpm**, one workspace, and one root lockfile.

## Increment 1

This increment provides a runnable local foundation: PostgreSQL, API database readiness, and a Spanish frontend shell. Inherited route/trip/ticket/reservation CRUD is **not a completed or concurrency-safe purchasing system**.

Read the [specification](documentation/specification.md), [implementation plan](documentation/implementation-plan.md), and [verification record](documentation/verification.md).

The [data-model specification](documentation/data-model/README.md) describes the proposed database, `/v1` backend contracts and frontend consumption. It covers dynamic routes, independent seat holds, no-charge checkout, ticket issuance and cancellation, mandatory identity verification, and staff workflows.

The [customer-experience catalogue](documentation/customer-experience/README.md) documents customer needs across the complete journey, from discovering destinations through payment, travel and aftercare. Its user stories are independent of the technical design and distinguish requested needs, proposals for validation and unresolved business policies.

Read the [employee experience catalogue](documentation/employee-experience/README.md) for registration review and travel catalogue management.

See the [admin experience catalogue](documentation/admin-experience/README.md) for staff management permissions and inherited employee duties.

## Startup

Use Node 22 (22.13 or newer), pnpm 11.21.0, and Docker Compose v2. Enable Corepack with `corepack enable` if using its package-manager shims. From this directory:

```sh
pnpm install --frozen-lockfile
pnpm setup:local
docker compose up --build -d --wait
```

`setup:local` creates an ignored `.env` with random database/JWT secrets only if the file does not already exist. It never overwrites configuration. See `.env.example` for variables; never commit `.env`.

| Service | Host address |
| --- | --- |
| Web | http://localhost:3000 |
| API health | http://localhost:4000/health |
| PostgreSQL | localhost:5432 (`DB_PUBLISHED_PORT` overrides it) |

Host ports bind only to `127.0.0.1`. Container database connections use `db:5432`, independently of the published port. Web-to-API checks use `API_INTERNAL_URL=http://api:4000`. Do not stop unrelated projects to resolve port conflicts without authorization.

```sh
docker compose ps
docker compose logs api web
docker compose restart
docker compose down
```

The new named database volume survives restart and ordinary `down`. Do not use `down -v` unless intentionally deleting this project's data. Existing bind-mounted database files are not deleted or migrated. Schema synchronization is explicitly enabled only for this local-development stack, not a production workflow.

## Development and verification

```sh
pnpm --filter chihuahuenos-back start:dev
pnpm --filter chihuahuenos-web dev
pnpm --filter chihuahuenos-back build
pnpm --filter chihuahuenos-web build
pnpm --filter chihuahuenos-back test --runInBand
pnpm --filter chihuahuenos-web typecheck
```

For host API development, start only `db` in Compose and use `.env`'s host `DB_HOST`/`DB_PORT`; if the published port changes, update local `DB_PORT` to match. Do not run host and container servers simultaneously on the same port. Docker overrides database connection settings with the internal service address.

Host frontend builds use standard Next output and `pnpm --filter chihuahuenos-web start`. Docker enables `NEXT_STANDALONE=true` for its compact runtime package; this avoids requiring Windows symbolic-link privileges for ordinary local builds.

`GET /health` returns HTTP 200 with `{"status":"ok","database":"up"}` after `SELECT 1`, or HTTP 503 with `{"status":"error","database":"down"}` on query failure. Internal errors and credentials are not returned.

## Workflow and constraints

Work on `dev` with local Conventional Commits. No push or merge is part of this increment. In the v1 target, an approved buyer holds each selected numbered seat for ten minutes. Checkout purchases the complete live selection for one trip without charging, then the buyer supplies passenger names for ticket issuance. See the [data-model decisions](documentation/data-model/README.md#agreed-requirements-and-traceability). Implementation is pending.

Next 14 is explicitly required and is [outside official support](https://nextjs.org/support-policy). This development foundation is not a production-readiness claim.
