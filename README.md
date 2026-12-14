# Wallet API

A small REST API for accounts, deposits, transfers, and balance reads. Balances are stored as integer paise. Deposits and transfers are idempotent and update balances transactionally.

## Requirements

- Node.js 24 or later
- npm

## Run locally

```sh
npm install
npm run dev
```

- `npm run dev` builds the TypeScript project and starts the server on port `3333`.
- On startup, the service creates the SQLite database directory and file if needed, then applies pending migrations.
- The runtime database is stored at `./data/wallet.sqlite` and is ignored by Git.

Copy `.env.example` to `.env` to override defaults. Supported settings:

| Variable              | Default                | Description                                                |
| --------------------- | ---------------------- | ---------------------------------------------------------- |
| `NODE_ENV`            | `development`          | `development`, `test`, or `production`                     |
| `PORT`                | `3333`                 | HTTP port                                                  |
| `DATABASE_PATH`       | `./data/wallet.sqlite` | SQLite database file                                       |
| `LOG_LEVEL`           | `info`                 | Pino log level                                             |
| `SHUTDOWN_TIMEOUT_MS` | `10000`                | Maximum graceful shutdown wait, from `10000` to `20000` ms |

## Endpoints

All account IDs and balances are JSON numbers. `amountPaise` must be a positive safe integer. Timestamps are Unix epoch milliseconds as stored in SQLite; clients can format them as needed.

### `GET /health`

- Liveness check.
- Returns `200` whenever the process can respond.

```json
{ "status": "healthy" }
```

### `GET /ready`

- Readiness check.
- Returns `200` when the server is listening and SQLite responds to a health probe; otherwise returns `503`.

```json
{ "status": "ready" }
```

```json
{ "status": "not_ready" }
```

### `POST /accounts`

- Create an account with a zero balance.
- The request body may be omitted or `{}`.

**Response — `201 Created`**

```json
{
  "accountId": 1,
  "balancePaise": 0,
  "createdAt": 1797139000000
}
```

### `GET /accounts/:id/balance`

- Read an account balance.
- `:id` must be a positive integer.

**Response — `200 OK`**

```json
{
  "accountId": 1,
  "balancePaise": 2500
}
```

### `POST /accounts/:id/deposit`

- Deposit paise into an account.
- Requires a nonempty `Idempotency-Key` header of at most 255 characters and a positive safe-integer amount.

**Request**

```http
Idempotency-Key: deposit-order-123
Content-Type: application/json
```

```json
{ "amountPaise": 500 }
```

**Response — `201 Created`**

```json
{
  "transactionId": 1,
  "accountId": 1,
  "depositPaise": 500,
  "depositedAt": 1797240000000
}
```

### `POST /accounts/transfer`

- Transfer paise between two different existing accounts.
- Requires a nonempty `Idempotency-Key` header of at most 255 characters.
- The transfer is atomic and cannot overdraw the source account.

**Request**

```http
Idempotency-Key: transfer-order-456
Content-Type: application/json
```

```json
{
  "fromAccountId": 1,
  "toAccountId": 2,
  "amountPaise": 300
}
```

**Response — `201 Created`**

```json
{
  "transactionId": 2,
  "fromAccountId": 1,
  "toAccountId": 2,
  "transferPaise": 300,
  "transferredAt": 1797350000000
}
```

## Idempotency and errors

- The service computes a request hash from the validated operation.
- Repeating a successful request with the same key and same input returns the original transaction; reusing the key with different input returns `409 Conflict`.
- A new key represents a new operation, even if its input matches a previous request.
- Failed operations are not recorded, so a retry can succeed after the issue is resolved.

Errors use this response shape:

```json
{
  "error": {
    "code": "UNPROCESSABLE",
    "message": "The source account has insufficient funds for this transfer."
  }
}
```

| HTTP status | Code            | Examples                                                             |
| ----------- | --------------- | -------------------------------------------------------------------- |
| `400`       | `INVALID`       | Invalid account ID, amount, body, or missing/invalid idempotency key |
| `404`       | `MISSING`       | Account does not exist                                               |
| `409`       | `CONFLICT`      | Idempotency key reused with different input                          |
| `422`       | `UNPROCESSABLE` | Source account does not have enough funds for the transfer           |
| `500`       | `UNEXPECTED`    | Unexpected server error                                              |

## Tests

```sh
npm test
npm run build
```

- Tests use a fresh in-memory SQLite database and do not start the persistent server.
- `npm test` builds the app before running the native `node:test` suite.
- `npm run build` runs the build alone.

## One thing I’d change

- I’d add authentication and account-level authorization so clients can only access accounts they’re allowed to use.
- I’d also version the public API under `/api/v1/`, add a transaction lookup endpoint for clients to confirm completed operations, and support optional webhooks after deposits and transfers with the transaction status.
- With more time, I’d add Biome for linting and formatting and run its checks before each commit.
