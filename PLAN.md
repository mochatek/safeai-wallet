# Wallet API implementation plan

Build a small Express wallet API with Node.js/TypeScript ES modules, built-in `node:sqlite`/Drizzle, Zod, Pino, and native `node:test`. Work phase by phase; plan the next phase before implementing it, and update this file as each phase is completed.

## Phases

1. **Tooling and project setup** — npm package, ESM scripts, TypeScript configuration, dependencies, and generated-file/database ignores. Runtime uses Node's built-in `node:sqlite` (Node 22.16+ or 24+).
2. **Schema and migrations** — accounts and shared transactions schema, constraints, migration generation, and persisted runtime database setup.
3. **Basic server and wiring** — Zod-validated environment with safe defaults injected as config; Express app, health endpoint, error handling, and startup migration; Pino request logging with `AsyncLocalStorage` context and a logger mixin.
4. **Resource structure** — one `src/modules/accounts/` resource for account creation/balance reads, deposits, and transfers; shared middleware stays under `src/middlewares/`.
5. **Implement accounts operations** — create/read accounts, deposit, then transfer with validation, atomic balance updates, and idempotency. Plan each operation before implementing it.
6. **Tests** — native `node:test` with in-memory SQLite; cover account operations, successful/refused transfers, idempotency outcomes and conflicts, and concurrent transfers preserving balances.
7. **Finalize README** — prerequisites, setup, one-command startup, automatic migrations, test command, reference to all endpoints.

## API and business rules

- `POST /accounts` accepts an empty body and creates a zero-balance account; `GET /accounts/:id/balance` requires a positive integer ID and returns not found for missing accounts.
- `POST /accounts/:id/deposit` requires an existing account, positive safe-integer `amountPaise`, and an `Idempotency-Key` header.
- `POST /transfers` requires distinct existing accounts, a positive safe-integer amount, sufficient source funds, and a safe resulting balance.
- Deposits and transfers require `Idempotency-Key`. Hash the validated request; replay stored definitive outcomes (including insufficient funds) for a matching key/hash and reject a key reused with a different hash. Validation failures do not consume keys; unexpected errors roll back.
- Store balances as integer paise. Keep account balances and a shared operation table (`kind`, `status`; deposit source is null). Commit each outcome and any balance changes atomically; debit conditionally and update transfer accounts in stable ID order.
- Use a persistent, Git-ignored SQLite file at runtime; create it and apply pending migrations at server startup. Tests use in-memory SQLite.

## Progress

- [x] Tooling and project setup
- [x] Schema and migrations
- [x] Basic server and wiring
- [x] Resource structure
- [x] Create account
- [x] Read balance
- [x] Deposit
- [ ] Transfer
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

## Completed phase: basic server and wiring

- Parse `NODE_ENV`, `PORT`, `DATABASE_PATH`, and `LOG_LEVEL` once with Zod defaults; pass the resulting config into startup and app setup rather than reading environment variables elsewhere.
- Open the persistent SQLite file, create its parent directory, enable foreign keys, initialize Drizzle with both table schemas, and apply pending migrations before listening.
- Add Express JSON parsing, a health module under `src/modules/health/`, and graceful shutdown of the HTTP server and SQLite connection.
- Keep request-context, not-found, and error-handler middleware under `src/middlewares/`. The 404 middleware throws an `AppError`; the global error handler maps application error codes to all HTTP statuses and response bodies. Request IDs flow through `AsyncLocalStorage` and Pino's `mixin` and are returned in a response header.
- Keep account, deposit, and transfer routes and business logic out of this phase. The TypeScript build passes.
- Use `node:sqlite` with Drizzle's native driver so SQLite does not require a native npm addon or local Python/C++ build toolchain. Drizzle ORM and Kit v1 RC are required; migration files have been converted to the v1 folder format. Node 23.3 lacks `StatementSync.setReturnArrays`, so supported runtimes are Node 22.16+ or 24+.

## Completed phase: resource structure

- Use one resource folder, `src/modules/accounts/`, for account creation/read, deposits, and transfers.
- Add and register the accounts router; keep health handling separate and shared middleware under `src/middlewares/`.
- Leave operation handlers, validation, repositories, and services for the implementation phase.

## Next phase plan: account operations

- Plan each operation before implementation; account creation, balance reads, and deposits are complete. Next implement transfers.
- Keep each operation's route, handler, Zod schema, repository, and service within `src/modules/accounts/`, adding files as needed.
- Expose account operations as named methods on one accounts handler object (`create`, `deposit`, `transfer`).
- Apply the endpoint validation and idempotency rules above; keep balance changes and operation records atomic.

## Completed operation: create account

- Add `POST /accounts` under the accounts module. Accept an empty body, insert an account using database defaults, and return `201` with its ID, zero balance, and ISO timestamp.
- Keep request validation in Zod and persistence in the accounts repository. TypeScript build passes.

## Completed operation: read balance

- Add `GET /accounts/:id/balance`; validate the path ID as a positive safe integer and return `400` for invalid IDs or `404` for missing accounts.
- Return the account ID and balance in paise. TypeScript build passes.

## Completed operation: deposit

- Add `POST /accounts/:id/deposit`; require a positive safe-integer amount and a nonempty `Idempotency-Key` of at most 255 characters.
- Hash the validated operation, replay matching successful requests, and reject key reuse with a different request using `409`.
- In one immediate SQLite transaction, update the account balance and record the deposit. Missing accounts fail without recording the key. TypeScript build passes.
