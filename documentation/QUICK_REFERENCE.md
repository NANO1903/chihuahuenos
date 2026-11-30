# Chihuahueños agent quick reference

The running API is registered through [V1Module](../src/v1/v1.module.ts). Its versioned [database migration](../src/v1/schema.ts) creates the v1 schema. Use the inherited modules below as historical references.

Start with the question you need to answer. **For current behavior, follow the source and tests. For intended customer behavior, start with the v1 decision register.** The project combines a runnable Nest API, a Next 14 frontend shell and PostgreSQL with specifications for a larger ticketing system.

## Requirements and decisions

| Looking for | Start here |
| --- | --- |
| Project purpose, local startup, URLs and development commands | [Project README](../README.md) |
| Foundation scope, roadmap and previously executed checks | [Specification](specification.md) · [Implementation plan](implementation-plan.md) · [Verification record](verification.md) |
| Customer rules for sign-in, identity, reservations, cart, checkout, ticket issuance, cancellation and time zones | [V1 service decisions](customer-experience/v1-service-decisions.md). Search by `DEC-` ID for the agreed rule or deferred scope. |
| Customer journey, accessibility, tooltips and broader discovery needs | [Journey map](customer-experience/README.md) · [Customer stories](customer-experience/user-stories.md). Check each `CUS-` story’s v1 scope before using its discovery criteria. |
| Employee permissions, review claims and catalogue changes after the first reservation | [Employee workflow](employee-experience/README.md) · [Employee stories](employee-experience/user-stories.md) |
| Admin permissions, staff profiles, role changes, exclusive profile editing and removal | [Permissions matrix](admin-experience/README.md) · [Admin stories](admin-experience/user-stories.md). Admins inherit employee duties and their restrictions. |
| Proposed entities, relationships, concurrency, file storage and migration gaps | [Data-model index and scenarios](data-model/README.md) · [Database design](data-model/database.md) |
| Proposed HTTP payloads, errors, permissions and UI data flow | [Backend contracts](data-model/backend-contracts.md) · [Frontend consumption](data-model/frontend-consumption.md) |

Use the customer decision register and confirmed role-specific stories for v1 acceptance. The data model and contracts follow independent ten-minute seat holds, no-charge checkout for one trip, names before ticket issuance, individual cancellation before departure, and separate endpoint time zones. Check the decision register and story scope for open policies.

## Running code

| Area | Entry points and what to inspect |
| --- | --- |
| API startup and module wiring | [Bootstrap](../src/main.ts) configures validation, cookies, CORS and the listening port. [AppModule](../src/app.module.ts) registers feature modules and configures TypeORM. |
| Accounts, login and permissions | [Auth module directory](../src/auth) contains the controller, service, DTOs and user entity. For effective access, follow a controller's decorators through [auth decorators](../src/auth/decorators) and [guards](../src/auth/guards). |
| Routes, trips, seat reservations and tickets | [Routes](../src/routes) · [Trips](../src/trips) · [Seat reservations](../src/seatreservation) · [Tickets](../src/tickets). Each controller declares HTTP routes, its DTOs define request validation, its service performs database operations and its entity declares stored fields and relations. The inherited CRUD is the place to check which purchase rules are actually enforced. |
| Readiness and test evidence | [Health controller](../src/health/health.controller.ts) checks database connectivity. [Health tests](../src/health/health.controller.spec.ts) and [environment tests](../src/config/environment.spec.ts) are executable suites. The verification record identifies checks run for the foundation. |
| Current web experience | [Home page](../frontend/app/page.tsx) contains the coming-soon screen and its local route list. [Layout](../frontend/app/layout.tsx) and [styles](../frontend/app/globals.css) define the surrounding presentation. For planned cart, ticket, review or staff-management screens, use the role stories above. |

## Workspace and operations

- **Packages and commands.** Nest lives at the root and Next in `frontend/`. Use pnpm throughout. The [backend manifest](../package.json) pins pnpm and defines API scripts. The [frontend manifest](../frontend/package.json) defines web scripts. Both use the [workspace declaration](../pnpm-workspace.yaml) and [shared lockfile](../pnpm-lock.yaml).
- **Local configuration.** Start with [example environment variables](../.env.example), [validation rules](../src/config/environment.ts) and the [local setup script](../scripts/setup-local-env.mjs). The generated local environment contains secrets. Use the example when documenting settings.
- **Containers.** [Compose](../docker-compose.yml) defines database, API and web services, dependencies, ports and persistent storage. The shared [Dockerfile](../Dockerfile) defines build targets. API startup applies versioned migrations with schema synchronization disabled.
- **Build and lint.** See [Nest CLI settings](../nest-cli.json), [backend TypeScript](../tsconfig.json), [backend build exclusions](../tsconfig.build.json), [backend ESLint](../eslint.config.mjs), [Next settings](../frontend/next.config.mjs), [web TypeScript](../frontend/tsconfig.json) and [web ESLint](../frontend/.eslintrc.json).

For a quick repository inventory, run `git ls-files` at the project root. To trace one rule across documents, use a command such as `rg -n 'DEC-04' documentation`. To find its current enforcement, continue from the relevant controller into the service and entity.
