# Increment 1 verification

Status: **complete for increment 1**, verified on 2026-11-16. This is a local foundation, not acceptance of the future purchasing system.

| Requirement | Check | Result |
| --- | --- | --- |
| F-01 | Branch and local commits | Implemented on `dev`, preserving the initial commit, with the five planned local Conventional Commits. No push or merge performed. |
| F-02 | pnpm import; frozen install; unchanged lockfile; no npm lockfiles | Imported original lockfile before deletion; frozen workspace installation passed with identical SHA-256 before/after. Native bcrypt hash/compare passed. |
| F-03 | API build and environment/JWT configuration | Backend build passed; seven environment-validation tests passed. JWT registration consolidated. |
| F-04 | HTTP health tests for successful/rejected queries | Two HTTP tests passed: public 200/up and sanitized 503/down. |
| F-05 | Web build, type check, rendered Spanish shell | Host build (including Next lint/type validation), separate typecheck, and Linux standalone build passed. Brave visual review confirmed heading, announcement, illustration, four planned routes, and footer; a clipped illustration caption was corrected and rechecked. |
| F-06 | Compose validation/builds, healthy services, host HTTP and internal connectivity | `docker compose config --quiet` and image builds passed. `up -d --wait` reported all three services healthy on 127.0.0.1 ports 5432/4000/3000. Host web and health requests returned 200; web-container request to API health returned 200/up. Anonymous GET /routes still returned 401. |
| F-07 | Database marker survives restart; unrelated resources untouched | Inserted a marker into `increment1_persistence_probe`, restarted the stack, and asserted its exact value afterward. Dropped the probe table successfully. Confirmed named volume `chihuahuenos-back_postgres_data`; no old volumes/bind-mounted data were deleted. |

No reservation-concurrency, purchase, payment, or identity acceptance is claimed. Next 14's unsupported status is a known requirement constraint. No runtime secrets belong in this record.

Host environment: Node 22.19.0, pnpm 11.21.0, Docker 28.3.3, Compose 2.39.2. Next 14.2.35 uses React 18.3.1. The initial Windows standalone packaging attempt failed because symlink creation was not permitted; standard host builds now work, while Docker explicitly enables standalone packaging. No Windows permission changes were made.

## Execution evidence and limits

- Backend: two Jest suites, nine passing tests. Database-failure behavior was exercised through HTTP with a rejected query double; successful database readiness was also checked against the real PostgreSQL container.
- Dependency installation: original npm resolutions imported before removing the old lockfile; `pnpm install --frozen-lockfile` completed with the lockfile SHA-256 unchanged. Native bcrypt was checked with a generated test hash and comparison.
- Runtime images install with pnpm and frozen lockfiles. Node executes the compiled API and Next standalone entrypoints, without requiring a package-manager download at runtime.
- `.env` was generated locally and excluded from Git and Docker build contexts. Tracked files were checked for accidental inclusion of the generated secret values; none were found. Markdown documentation links resolved.
- Next build emitted a nonblocking stale Browserslist-data warning. Older ESLint versions emitted deprecation notices; upgrading framework/tooling majors was outside this increment. Frontend lint/type validation passed; a full inherited-backend lint cleanup is not claimed.
- No business-flow concurrency test, actual purchase, payment, or identity upload was performed. Those requirements remain pending as recorded in the specification and roadmap.

## Data-model documentation review — 2026-11-27

Status: **documentation reviewed; proposed functionality not implemented or tested**. Read the [data-model index](data-model/README.md) in database → backend → frontend order.

| Check actually performed | Result and limit |
| --- | --- |
| Read the five inherited entities, relevant services/controllers/DTOs, authentication guards/decorator, application setup and frontend page | Current-state observations link to source. Declared code was inspected; live database rows were not inspected. |
| Review dictionary, cardinalities, allocation lifecycle and layer-to-layer projections | Target model distinguishes historical reservation items from the authoritative seat slot; backend-owned fields, private data and frontend drafts are separated. This is a document consistency review, not a concurrency proof from running software. |
| Review requirement/scenario references and relative Markdown paths/heading anchors | Requirements DM-01 through DM-10 map to contracts and proposed scenarios V-01 through V-18; relative links resolve. |
| Review changed-file scope and Git whitespace validation | Changes are confined to Markdown in this repository; no source, dependency, runtime configuration, migration or generated artifact is changed. |

No installation, build, application/database startup, HTTP exercise, S3 operation or automated behavior test was performed for this documentation increment. Foundation results above remain historical results from 2026-11-16, not reruns. All new [verification scenarios](data-model/README.md#proposed-verification-scenarios) are proposed and unexecuted. Implementation must validate real PostgreSQL races, storage failure recovery, authorization and frontend behavior before claiming those capabilities.
