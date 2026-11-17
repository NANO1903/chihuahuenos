# Increment 1 verification

Status: **in progress**. Checks are not passed until actual results are recorded.

| Requirement | Check | Result |
| --- | --- | --- |
| F-01 | Branch and local commits | Pending |
| F-02 | pnpm import; frozen install; unchanged lockfile; no npm lockfiles | Imported original lockfile before deletion; frozen workspace installation passed with identical SHA-256 before/after. Native bcrypt hash/compare passed. |
| F-03 | API build and environment/JWT configuration | Backend build passed; seven environment-validation tests passed. JWT registration consolidated. |
| F-04 | HTTP health tests for successful/rejected queries | Two HTTP tests passed: public 200/up and sanitized 503/down. |
| F-05 | Web build, type check, rendered Spanish shell | Host build (including Next lint/type validation) and separate typecheck passed; browser check pending. |
| F-06 | Compose validation/builds, healthy services, host HTTP and internal connectivity | Pending |
| F-07 | Database marker survives restart; unrelated resources untouched | Pending |

No reservation-concurrency, purchase, payment, or identity acceptance is claimed. Next 14's unsupported status is a known requirement constraint. No runtime secrets belong in this record.

Host environment: Node 22.19.0, pnpm 11.21.0, Docker 28.3.3, Compose 2.39.2. Next 14.2.35 uses React 18.3.1. The initial Windows standalone packaging attempt failed because symlink creation was not permitted; standard host builds now work, while Docker explicitly enables standalone packaging. No Windows permission changes were made.
