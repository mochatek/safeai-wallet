# Wallet API implementation plan

Build a small Express wallet API with Node.js/TypeScript ES modules, built-in `node:sqlite`/Drizzle, Zod, Pino, and native `node:test`. Work phase by phase; plan the next phase before implementing it, and update this file as each phase is completed.

## Phases

1. **Tooling and project setup** — npm package, ESM scripts, TypeScript configuration, dependencies, and generated-file/database ignores. Runtime uses Node's built-in `node:sqlite` (Node 22.16+ or 24+).
2. **Schema and migrations** — accounts and shared transactions schema, constraints, migration generation, and persisted runtime database setup.
3. **Basic server and wiring** — Zod-validated environment with safe defaults injected as config; Express app, health/readiness endpoints, error handling, and startup migration; Pino request logging with `AsyncLocalStorage` context and a logger mixin.
4. **Resource structure** — one `src/modules/accounts/` resource for account creation/balance reads, deposits, and transfers; shared middleware stays under `src/middlewares/`.
5. **Implement accounts operations** — create/read accounts, deposit, then transfer with validation, atomic balance updates, and idempotency. Plan each operation before implementing it.
6. **Tests** — native `node:test` with in-memory SQLite; cover account operations, validation, successful/refused transfers, idempotency outcomes and conflicts, and concurrent transfers preserving balances. **Complete.**
7. **Finalize README** — prerequisites, setup, one-command startup, automatic migrations, test command, reference to all endpoints. **Complete.**

## API and business rules

- `POST /accounts` accepts an empty body and creates a zero-balance account; `GET /accounts/:id/balance` requires a positive integer ID and returns not found for missing accounts.
- `POST /accounts/:id/deposit` requires an existing account, positive safe-integer `amountPaise`, and an `Idempotency-Key` header.
- `POST /accounts/transfer` requires distinct existing accounts, a positive safe-integer amount, and sufficient source funds.
- Deposits and transfers require `Idempotency-Key`. Hash the validated request; replay successful operations for a matching key/hash and reject a key reused with a different hash. Insufficient funds returns `422`; failed requests do not consume keys.
- Store balances as integer paise. Keep a shared successful-operation table (`kind`; deposit source is null). Commit each operation and balance changes atomically; debit conditionally and update transfer accounts in stable ID order.
- Use a persistent, Git-ignored SQLite file at runtime; create it and apply pending migrations at server startup. Tests use in-memory SQLite.

## Progress

- [x] Tooling and project setup
- [x] Schema and migrations
- [x] Basic server and wiring
- [x] Resource structure
- [x] Create account
- [x] Read balance
- [x] Deposit
- [x] Transfer
- [x] Tests
- [x] README

## Completed phase: schema and migrations

- Put each table definition in its own file under `src/db/schemas/`: `accounts.ts` and `transactions.ts`.
- Define `accounts` with an auto-incrementing integer primary key, integer `balance_paise` defaulting to zero, and a database-generated UTC Unix epoch-millisecond timestamp. Constrain paise values to nonnegative integers; validate positive safe-integer operation amounts in the service.
- Define one `transactions` table for successful operations only: auto-incrementing integer ID, globally unique idempotency key, SHA-256 request hash, `kind` (`deposit` or `transfer`), nullable source account, required destination account, positive integer paise amount, and a database-generated UTC Unix epoch-millisecond timestamp.
- Do not persist refused transfers. Insufficient funds returns `422` without consuming the idempotency key, so a retry is evaluated against the current balance.
- Add foreign keys and table checks: deposits have a null source; transfers have non-null source and destination accounts; keys and request hashes have valid lengths. Reject self-transfers in service validation.
- Keep schema definitions in Drizzle and generate a checked-in SQLite migration with drizzle-kit. Runtime migration execution and database connection wiring belong to the following server phase.
- Do not implement repositories, API routes, or business operations in this phase. TypeScript build passes; server migration execution is part of the next phase.

## Completed phase: basic server and wiring

- Parse `NODE_ENV`, `PORT`, `DATABASE_PATH`, and `LOG_LEVEL` once with Zod defaults; pass the resulting config into startup and app setup rather than reading environment variables elsewhere.
- Open the persistent SQLite file, create its parent directory, enable foreign keys, initialize Drizzle with both table schemas, and apply pending migrations before listening.
- Add Express JSON parsing, `/health` liveness and `/ready` readiness endpoints under `src/modules/health/`, and graceful shutdown of the HTTP server and SQLite connection. `/health` returns healthy while the process can respond. `/ready` requires the app readiness flag and a passing database probe; the flag is set after listening and reset during shutdown.
- Keep request-context, not-found, and error-handler middleware under `src/middlewares/`. The 404 middleware throws an `AppError`; the global error handler maps application error codes to all HTTP statuses and response bodies. Request IDs flow through `AsyncLocalStorage` and Pino's `mixin` and are returned in a response header.
- Keep account, deposit, and transfer routes and business logic out of this phase. The TypeScript build passes.
- Use `node:sqlite` with Drizzle's native driver so SQLite does not require a native npm addon or local Python/C++ build toolchain. Drizzle ORM and Kit v1 RC are required; migration files have been converted to the v1 folder format. Node 23.3 lacks `StatementSync.setReturnArrays`, so supported runtimes are Node 22.16+ or 24+.

## Completed phase: resource structure

- Use one resource folder, `src/modules/accounts/`, for account creation/read, deposits, and transfers.
- Add and register the accounts router; keep health handling separate and shared middleware under `src/middlewares/`.
- Leave operation handlers, validation, repositories, and services for the implementation phase.

## Completed phase: tests

- Add native `node:test` coverage for account creation, balance reads, request validation, successful/refused operations, same-key retries, request-hash conflicts, different-key requests, and concurrently scheduled transfers conserving the total balance.
- Use a fresh in-memory SQLite database per operation test. `npm test` builds the TypeScript app before running the tests; it does not start the persistent server.
- The transfer tests exposed and fixed a destination balance update that was not being executed. All 19 tests pass, including successful, refused, and opposing transfer attempts.

## Completed phase: finalize README

- Document prerequisites and configuration, one-command startup and automatic migrations, health/readiness behavior, every account endpoint with request and response examples, validation and idempotency behavior, error codes, and test commands.

## Completed operation: create account

- Add `POST /accounts` under the accounts module. Accept an empty body, insert an account using database defaults, and return `201` with its ID, zero balance, and Unix epoch-millisecond timestamp.
- Keep request validation in Zod and persistence in the accounts repository. TypeScript build passes.

## Completed operation: read balance

- Add `GET /accounts/:id/balance`; validate the path ID as a positive safe integer and return `400` for invalid IDs or `404` for missing accounts.
- Return the account ID and balance in paise. TypeScript build passes.

## Completed operation: deposit

- Add `POST /accounts/:id/deposit`; require a positive safe-integer amount and a nonempty `Idempotency-Key` of at most 255 characters.
- Hash the validated operation, replay matching successful requests, and reject key reuse with a different request using `409`.
- In one immediate SQLite transaction, update the account balance and record the deposit. Missing accounts fail without recording the key. TypeScript build passes.

## Completed operation: transfer

- Add `POST /accounts/transfer`; validate distinct positive account IDs, positive safe-integer `amountPaise`, and the required `Idempotency-Key`.
- Hash the validated request; replay a matching successful transfer and reject key reuse with different input.
- In one immediate SQLite transaction, check both accounts and source funds, update both balances in account-ID order, and record successful transfers only. Insufficient funds returns `422` without recording the key; TypeScript build passes.
- Check each update result: a missing source or destination returns `404`, while any failure rolls back both balance changes.
- Add a migration that removes the transaction status column and old insufficient-funds records.
