# Agent guidance

## Goal

Build a small, understandable wallet API for the backend take-home assessment. Prioritize correctness, a straightforward run path, and code reviewers can follow.

## Assessment requirements

- Accounts hold integer balances in paise; accept only valid positive integer amounts for deposits and transfers.
- Support account creation, deposits, transfers, and balance reads.
- Reject transfers that would overdraw the source account. Apply each transfer atomically so both account balances change together or neither does.
- Include tests for one successful transfer and one refused transfer.
- Add a README with setup instructions and one command to run the service, plus the test command.
- Idempotency, concurrent-transfer coverage, and persistence across restarts are optional stretches. Prefer a small, reliable core over optional features that add unnecessary complexity.

## Stack

- Node.js and TypeScript, using ES modules.
- Express for the REST API.
- npm for package management.
- SQLite with Drizzle ORM; use drizzle-kit for migrations.
- Zod for input validation.
- Pino for structured logging.
- Native `node:test` for tests.

## Design and coding

- Use a small modular structure: controllers handle HTTP, services hold business rules, and repositories handle database access.
- Keep modules and dependencies minimal; do not add layers, abstractions, or optional features without a clear need.
- Use arrow functions for functions.
- Put module exports together at the end of each file; avoid inline exports. Follow the project's ES module conventions consistently.
- Add short comments only where intent or a non-obvious decision needs clarification.
- Validate request input with Zod and return clear, consistent HTTP errors. Keep HTTP concerns in controllers and wallet rules in services.
- Use integer paise throughout; never use floating-point arithmetic for balances. Use a database transaction for transfers.
- Keep the README practical: prerequisites, setup, migrations if needed, run command, and test command.
- Before wrapping up, review the changes, run the relevant tests, and report what was checked plus one thing that could be improved later.
