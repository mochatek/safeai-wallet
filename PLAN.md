# Wallet API implementation plan

Build a small Express wallet API with Node.js/TypeScript ES modules, SQLite/Drizzle, Zod, Pino, and native `node:test`. Work phase by phase; plan the next phase before implementing it, and update this file as each phase is completed.

## Phases

1. **Tooling and project setup** — npm package, ESM scripts, TypeScript configuration, dependencies, and generated-file/database ignores.
2. **Schema and migrations** — accounts and shared transactions schema, constraints, migration generation, and persisted runtime database setup.
3. **Basic server and wiring** — Zod-validated environment with safe defaults injected as config; Express app, health endpoint, error handling, and startup migration; Pino request logging with `AsyncLocalStorage` context and a logger mixin.
4. **Resource structure** — resource folders using route, handler, request schema, repository, and service modules; shared error and database wiring only where needed.
5. **Implement modules** — accounts (create/read), deposits, then transfers with validation, atomic balance updates, and idempotency. Plan each module before implementing it.
6. **Tests** — native `node:test` with in-memory SQLite; cover account operations, successful/refused transfers, idempotency outcomes and conflicts, and concurrent transfers preserving balances.
7. **Finalize README** — prerequisites, setup, one-command startup, automatic migrations, test command, reference to all endpoints.

## API and business rules

- `POST /accounts` creates a zero-balance account; `GET /accounts/:id/balance` reads it.
- `POST /accounts/:id/deposits` requires an existing account and positive safe-integer `amountPaise`.
- `POST /transfers` requires distinct existing accounts, a positive safe-integer amount, sufficient source funds, and a safe resulting balance.
- Deposits and transfers require `Idempotency-Key`. Hash the validated request; replay stored definitive outcomes (including insufficient funds) for a matching key/hash and reject a key reused with a different hash. Validation failures do not consume keys; unexpected errors roll back.
- Store balances as integer paise. Keep account balances and a shared operation table (`kind`, `status`; deposit source is null). Commit each outcome and any balance changes atomically; debit conditionally and update transfer accounts in stable ID order.
- Use a persistent, Git-ignored SQLite file at runtime; create it and apply pending migrations at server startup. Tests use in-memory SQLite.

## Progress

- [x] Tooling and project setup
- [ ] Schema and migrations
- [ ] Basic server and wiring
- [ ] Resource structure
- [ ] Accounts, deposits, and transfers
- [ ] Tests
- [ ] README
