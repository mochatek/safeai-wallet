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

- `POST /accounts` creates a zero-balance account; `GET /accounts/:id/balance` requires a positive integer ID and returns not found for missing accounts.
- `POST /accounts/:id/deposits` requires an existing account and positive safe-integer `amountPaise`.
- `POST /transfers` requires distinct existing accounts, a positive safe-integer amount, sufficient source funds, and a safe resulting balance.
- Deposits and transfers require `Idempotency-Key`. Hash the validated request; replay stored definitive outcomes (including insufficient funds) for a matching key/hash and reject a key reused with a different hash. Validation failures do not consume keys; unexpected errors roll back.
- Store balances as integer paise. Keep account balances and a shared operation table (`kind`, `status`; deposit source is null). Commit each outcome and any balance changes atomically; debit conditionally and update transfer accounts in stable ID order.
- Use a persistent, Git-ignored SQLite file at runtime; create it and apply pending migrations at server startup. Tests use in-memory SQLite.

## Progress

- [x] Tooling and project setup
- [x] Schema and migrations
- [ ] Basic server and wiring
- [ ] Resource structure
- [ ] Accounts, deposits, and transfers
- [ ] Tests
- [ ] README

## Completed phase: schema and migrations

- Put each table definition in its own file under `src/db/schemas/`: `accounts.ts` and `transactions.ts`.
- Define `accounts` with an auto-incrementing integer primary key, integer `balance_paise` defaulting to zero, and a database-generated UTC Unix epoch-millisecond timestamp. Constrain paise values to nonnegative integers; validate positive safe-integer operation amounts in the service.
- Define one `transactions` table for successful operations and definitive insufficient-funds outcomes: auto-incrementing integer ID, globally unique idempotency key, SHA-256 request hash, `kind` (`deposit` or `transfer`), internal outcome `status`, nullable source account, required destination account, nonnegative integer paise amount, and a database-generated UTC Unix epoch-millisecond timestamp.
- Define transaction status codes in a centralized application constant and constrain the database to the same set: `DEPOSIT_SUCCEEDED`, `TRANSFER_SUCCEEDED`, and `TRANSFER_INSUFFICIENT_FUNDS`. Keep `kind` and `status` separate so additional outcomes can be added explicitly later.
- Add foreign keys and table checks: deposits have a null source; transfers have non-null source and destination accounts; status codes must match operation kind; keys and request hashes have valid lengths. Reject self-transfers in service validation.
- Keep schema definitions in Drizzle and generate a checked-in SQLite migration with drizzle-kit. Runtime migration execution and database connection wiring belong to the following server phase.
- Do not implement repositories, API routes, or business operations in this phase. TypeScript build passes; server migration execution is part of the next phase.

## Next phase plan: basic server and wiring

- Parse `NODE_ENV`, `HOST`, `PORT`, `DATABASE_PATH`, and `LOG_LEVEL` once with Zod defaults; pass the resulting config into startup and app setup rather than reading environment variables elsewhere.
- Open the persistent SQLite file, create its parent directory, enable foreign keys, initialize Drizzle with both table schemas, and apply pending migrations before listening.
- Add Express JSON parsing, a health route, not-found and centralized error handling, and graceful shutdown of the HTTP server and SQLite connection.
- Add request middleware that starts `AsyncLocalStorage` with a generated request ID and returns it in a response header. Configure Pino `mixin` to read the current request context and log request completion.
- Keep account, deposit, and transfer routes and business logic out of this phase; finish with a build review and phase commit.
