# Chihuahueños

Start with the [agent quick reference](documentation/QUICK_REFERENCE.md) to locate requirements, source code, configuration and verification evidence.

Ticket-purchasing project for Chihuahueños S.A. de C.V. Nest lives at the repository root and Next 14 in `frontend/`. Both use **pnpm**, one workspace, and one root lockfile.

## Backend v1

The Nest API serves public catalogue reads, customer accounts, identity review, booking and ticketing, and staff administration under `/v1`. The Spanish Next frontend is the existing shell. Use the [API contracts](documentation/data-model/backend-contracts.md) for direct API integration.

Read the [specification](documentation/specification.md), [implementation plan](documentation/implementation-plan.md), and [verification record](documentation/verification.md).

The [data-model specification](documentation/data-model/README.md) describes the database design, `/v1` backend contracts and planned frontend consumption. It covers dynamic routes, independent seat holds, no-charge checkout, ticket issuance and cancellation, mandatory identity verification, and staff workflows.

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

The named database volume `chihuahuenos_postgres_data` survives restart and ordinary `down`. If you have data in the former `chihuahuenos-back_postgres_data` volume, stop the old stack and copy that volume into the new one before starting Compose under the new project name. Keep the original until you verify the copy. The API applies versioned migrations at startup. The `v1` schema starts with four directional routes and empty trip inventory. The inherited public-schema tables remain available as an archive.

## First admin and private storage

Create the initial admin from an interactive terminal after Compose is healthy.

```sh
docker compose exec api node dist/v1/bootstrap-admin.js
```

The administrator assigns temporary staff passwords through the API. First sign-in requires password replacement before staff operations become available.

Set `AWS_REGION`, `AWS_S3_BUCKET`, and `AWS_S3_PREFIX` in the ignored local `.env`. Use a dedicated versioned S3 bucket with all four bucket-level public-access blocks enabled, bucket-owner-enforced ownership, and server-side encryption. Compose accepts the standard `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and optional `AWS_SESSION_TOKEN`. Use short-lived credentials scoped to the configured bucket and object prefix. The service needs bucket public-access and versioning reads, version listings under its prefix, and scoped object write, read, version read and version delete access. Host deployments can use the AWS SDK credential provider chain.

Public catalogue and non-file API operations can run before storage is configured. File operations return `503 STORAGE_UNAVAILABLE` until a supported private S3 bucket is available.

```sh
node --env-file=.env scripts/check-private-s3.mjs
```

This check writes and removes one synthetic file under the configured prefix's `smoke/` directory.

## Development and verification

```sh
pnpm --filter chihuahuenos start:dev
pnpm --filter chihuahuenos-web dev
pnpm --filter chihuahuenos build
pnpm --filter chihuahuenos-web build
pnpm --filter chihuahuenos test --runInBand
# PowerShell with the project database service running
$env:RUN_V1_INTEGRATION = "1"
node --env-file=.env node_modules/jest/bin/jest.js --runInBand
pnpm --filter chihuahuenos-web typecheck
```

For host API development, start only `db` in Compose and use `.env`'s host `DB_HOST`/`DB_PORT`; if the published port changes, update local `DB_PORT` to match. Do not run host and container servers simultaneously on the same port. Docker overrides database connection settings with the internal service address.

Host frontend builds use standard Next output and `pnpm --filter chihuahuenos-web start`. Docker enables `NEXT_STANDALONE=true` for its compact runtime package; this avoids requiring Windows symbolic-link privileges for ordinary local builds.

`GET /health` returns HTTP 200 with `{"status":"ok","database":"up"}` after `SELECT 1`, or HTTP 503 with `{"status":"error","database":"down"}` on query failure. Internal errors and credentials are not returned.

## Workflow and constraints

The backend v1 implementation is on `feat/backend-v1`. The integration suite creates and removes a disposable database using the local PostgreSQL connection. Use the `Origin` value configured in `CORS_ORIGINS` for login, registration, and unsafe requests. Send the session cookie and the `X-CSRF-Token` from login or `GET /v1/me` for authenticated writes. Keep Secure cookies enabled on HTTPS deployments. Compose uses HTTP on loopback.

Next 14 is explicitly required and is [outside official support](https://nextjs.org/support-policy). This development foundation is not a production-readiness claim.
