# AGENTS.md

Shared instructions for the project's AI agents (Claude Code, Codex, and OpenCode).

## Project

Bancosol intranet, developed as a final degree project (TFG). The repository contains:

- `api/`: Spring Boot backend (JPA, Flyway, Security, Redis) on PostgreSQL.
- `frontend/`: SPA with React, TypeScript, Vite, TanStack Router, and TanStack Query. Uses `pnpm`.
- `docs/`: project documentation with Zensical, including meeting notes.
- `compose.yml`: local development environment.

## Commands

- Full environment: `docker compose up --build` from the repository root.
- Backend tests: `docker compose run --rm app bash ./mvnw test` from the repository root. The tests start the full Spring context, so they need PostgreSQL and the `DB_*` variables from `.env`; Compose provides both. Running `./mvnw test` directly on the host fails without them. The tests run Flyway against the local development database.
- Frontend, from `frontend/`: `pnpm check` (format and lint), `pnpm test`, and `pnpm build`.
- Documentation: `make docs-serve` or `make docs-build`.

## Rules

- AI supports implementation. The team makes design and architecture decisions, and every change goes through human review.
- Language:
  - **Spanish** for everything the team reads: documentation in `docs/` and `README.md` files, meeting notes, ADRs, issues, pull requests, and commit summaries.
  - **English** for code, identifiers, and the agent configuration (`AGENTS.md` and the skills).
  - Skills are written in English, but the content they produce for the team must be in Spanish.
- Open pull requests against `dev`.
- Do not edit `.env`, `frontend/src/routeTree.gen.ts`, or `volumes/`.
- Before proposing an architecture change, check the ADRs in `docs/adr/` and the product and domain decisions in `docs/decisions/`. If a decision on architecture or technology is needed, ask the team first and record it as an ADR; record product, scope, or domain decisions in `docs/decisions/`. Each folder keeps its own numbering. Do not decide it silently in code.
- Deliver each feature complete in one pull request: backend, frontend, tests, and documentation.
- Tests must check real behavior. Do not write tests that always pass.
- Every endpoint declares the roles allowed to use it. If the roles are not specified, ask before implementing.
- For every permission-protected endpoint, authorization tests must exercise every configured role against that endpoint: allow roles whose catalog assignments include the required permission and deny roles whose assignments do not. For each role without the permission, make an authenticated request and assert that the endpoint actually rejects access with HTTP 403; checking catalog assignments alone is insufficient. Also test an unauthenticated request and assert the rejection status required by the endpoint's access contract, normally HTTP 401. A task is not complete until every role has explicit allow/deny coverage for each affected endpoint, including unauthenticated access.
- Update the documentation together with the code. If a change alters commands, configuration, environment variables, ports, conventions, the data model, or a recorded decision, update `docs/` (or `model.dbml`, a `README.md`, or the related ADR) in the same pull request. Follow the `tfg-project-docs` skill.

## Code

- Identifiers and code in English. Do not write comments; names must explain the code.
- Constants in `UPPER_SNAKE_CASE`, at the top of the file, right below the imports.
- Every request DTO declares Jakarta Validation constraints for each field, matching the domain model and the database schema: required values, maximum lengths where required by the field or its database column, formats, positive reference ids, and cross-field rules. Reuse the shared constraints in `es.bancosol.api.common.validation` (`@ShortText`, `@PhoneNumber`) instead of repeating limits or patterns, and report cross-field rules on the affected field with a class-level validator. Controllers receive the DTO with `@Valid`, and tests cover valid and invalid input (see ADR-0023).
- `camelCase` for functions and variables, with descriptive names. Do not use one-letter names.
- Keep functions short, reusable, and with a single clear responsibility.
- Keep the code of the three developers consistent with each other.

## Frontend interface

- Style with Tailwind CSS using the design tokens in `frontend/src/index.css` (`brand`, `surface`, `line`, `fg`, `ok`, `warn`, `danger`, `info`…). Do not add CSS files or hard-coded colors when a token exists. Use `lucide-react` for icons (see ADR-0024).
- Always build screens with the shared components in `frontend/src/shared/components/` first.
- If no shared component fits, look for an existing one that can cover the case with a small, generic extension.
- If none exists, decide whether the element will repeat across several screens or features. If it will, create it in `shared/components/` as a generic component. If it will not, implement it directly in the feature that uses it.
- Evaluate UI permissions strictly against `user.permissions` using `frontend/src/shared/permissions/` (`PERMISSIONS`, `usePermissions`, `filterByPermissions`) and `frontend/src/shared/components/Can.tsx`; never check role names (including `ADMIN`) to show or hide interface elements.
- When implementing a screen in `frontend/src/app/navigation.ts`, declare its `access` requirement (usually `{ anyOf: [...] }` listing all permissions used inside that screen) unless the screen is open to every authenticated user. Do not add `access` to unimplemented placeholder entries until their feature is implemented. Empty sidebar sections hide automatically, `Ctrl+K` mirrors the same filter, and `AppLayout` guards direct URL access.
- Do not call `/permissions` to resolve descriptions on HTTP `403` errors (not every role has `PERMISSION_LIST`); `frontend/src/shared/api/client.ts` already parses `requiredPermission`, logs diagnostic details, and triggers a global error toast (see ADR-0026).

## Modules

- Shared domain modules: `Users`, `Auth`, `Collaborator`, `Shops`, `Campaigns`, `Logs`, `Territory`, `Turns`, `Auditory`, `Notifications`, `Reports`. Backend, frontend, and the mobile app share these concepts.
- Each backend module uses the layers `Controller`, `DTO`, `Entity`, `Exception`, `Repository`, and `Service`.
- Ask for human validation before creating a new folder or module.

## Skills

The project skills live in `.agents/skills/`. `.claude/skills` is a symbolic link to that folder so that Claude Code loads them; always create or edit skills in `.agents/skills/`.

## Workflow and commits

A single task may require multiple commits. Before staging any changes or creating each commit, you must ask for explicit human approval.

If the response is "yes", stage the relevant changes, create the commit, and proceed with the next part of the task.

Otherwise, do not stage or commit anything. Continue implementing the requested changes without committing, and ask for approval again once the work is completed.

This approval process must be repeated independently before every commit. Never stage or create a commit without explicit human approval.
