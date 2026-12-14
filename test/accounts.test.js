import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, it } from "node:test";
import transactions from "../dist/db/schemas/transactions.js";
import { createDatabase } from "../dist/db/client.js";
import { createAccountsRepository } from "../dist/modules/accounts/accounts.repository.js";
import {
  accountIdParamsSchema,
  depositRequestSchema,
  idempotencyKeySchema,
  transferRequestSchema,
} from "../dist/modules/accounts/accounts.schema.js";
import { createAccountsService } from "../dist/modules/accounts/accounts.service.js";
import { APP_ERRORS, TRANSACTION_KIND } from "../dist/shared/constants.js";
import { AppError } from "../dist/shared/error.js";

describe("account request validation", () => {
  it("accepts valid deposit and transfer requests", () => {
    assert.equal(
      depositRequestSchema.safeParse({ amountPaise: 1 }).success,
      true,
    );
    assert.equal(
      transferRequestSchema.safeParse({
        fromAccountId: 1,
        toAccountId: 2,
        amountPaise: 1,
      }).success,
      true,
    );
    assert.equal(idempotencyKeySchema.safeParse("request-1").success, true);
  });

  it("rejects invalid amounts, IDs, self-transfers, extra fields, and keys", () => {
    for (const id of ["0", "-1", "1.5", "abc"]) {
      assert.equal(accountIdParamsSchema.safeParse({ id }).success, false);
    }

    for (const amountPaise of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      assert.equal(
        depositRequestSchema.safeParse({ amountPaise }).success,
        false,
      );
    }
    for (const key of ["", "  ", "k".repeat(256)]) {
      assert.equal(idempotencyKeySchema.safeParse(key).success, false);
    }

    for (const input of [
      { fromAccountId: 1, toAccountId: 1, amountPaise: 1 },
      { fromAccountId: 0, toAccountId: 2, amountPaise: 1 },
      { fromAccountId: 1, toAccountId: 2, amountPaise: 0 },
      {
        fromAccountId: 1,
        toAccountId: 2,
        amountPaise: 1,
        unexpected: true,
      },
    ]) {
      assert.equal(transferRequestSchema.safeParse(input).success, false);
    }
  });
});

describe("account operations", () => {
  let state;
  let service;

  beforeEach(() => {
    state = createDatabase(":memory:");
    service = createAccountsService(createAccountsRepository(state.database));
  });

  afterEach(() => {
    state.client.close();
  });

  describe("create account", () => {
    it("creates an account with a zero balance", () => {
      const account = service.createAccount();

      assert.equal(account.id > 0, true);
      assert.equal(account.balancePaise, 0);
    });
  });

  describe("get balance", () => {
    it("reads the balance of an existing account", () => {
      const account = service.createAccount();
      service.deposit(account.id, 250, "deposit-1");

      assert.equal(service.getBalance(account.id).balancePaise, 250);
    });

    it("rejects a balance read for a missing account", () => {
      const missingAccountId = service.createAccount().id + 1;

      assert.throws(
        () => service.getBalance(missingAccountId),
        (error) =>
          error instanceof AppError && error.code === APP_ERRORS.MISSING.code,
      );
    });
  });

  describe("deposit", () => {
    it("credits the account", () => {
      const account = service.createAccount();
      const deposit = service.deposit(account.id, 500, "deposit-1");

      assert.equal(deposit.kind, TRANSACTION_KIND.DEPOSIT);
      assert.equal(service.getBalance(account.id).balancePaise, 500);
    });

    it("rejects a missing account without consuming the key", () => {
      const missingAccountId = service.createAccount().id + 1;

      assert.throws(
        () => service.deposit(missingAccountId, 100, "deposit-1"),
        (error) =>
          error instanceof AppError && error.code === APP_ERRORS.MISSING.code,
      );

      const account = service.createAccount();
      assert.equal(account.id, missingAccountId);
      service.deposit(account.id, 100, "deposit-1");
      assert.equal(service.getBalance(account.id).balancePaise, 100);
    });

    it("replays the same key and request", () => {
      const account = service.createAccount();
      const first = service.deposit(account.id, 500, "deposit-1");
      const retry = service.deposit(account.id, 500, "deposit-1");

      assert.equal(retry.id, first.id);
      assert.equal(service.getBalance(account.id).balancePaise, 500);
    });

    it("rejects the same key with a different request hash", () => {
      const account = service.createAccount();
      service.deposit(account.id, 500, "deposit-1");

      assert.throws(
        () => service.deposit(account.id, 600, "deposit-1"),
        (error) =>
          error instanceof AppError && error.code === APP_ERRORS.CONFLICT.code,
      );
      assert.equal(service.getBalance(account.id).balancePaise, 500);
    });

    it("applies the same request with a new key", () => {
      const account = service.createAccount();
      const first = service.deposit(account.id, 500, "deposit-1");
      const second = service.deposit(account.id, 500, "deposit-2");

      assert.notEqual(first.id, second.id);
      assert.equal(first.requestHash, second.requestHash);
      assert.equal(service.getBalance(account.id).balancePaise, 1000);
    });
  });

  describe("transfer", () => {
    it("records a successful transfer and its request hash", () => {
      const source = service.createAccount();
      const destination = service.createAccount();
      service.deposit(source.id, 1000, "fund-source");

      const transfer = service.transfer(
        source.id,
        destination.id,
        350,
        "transfer-1",
      );
      const expectedHash = createHash("sha256")
        .update(
          JSON.stringify({
            kind: TRANSACTION_KIND.TRANSFER,
            fromAccountId: source.id,
            toAccountId: destination.id,
            amountPaise: 350,
          }),
        )
        .digest("hex");

      assert.equal(transfer.kind, TRANSACTION_KIND.TRANSFER);
      assert.equal(transfer.requestHash, expectedHash);
      assert.equal(service.getBalance(source.id).balancePaise, 650);
      assert.equal(service.getBalance(destination.id).balancePaise, 350);
    });

    it("replays the same key and hash without applying the transfer twice", () => {
      const source = service.createAccount();
      const destination = service.createAccount();
      service.deposit(source.id, 1000, "fund-source");

      const original = service.transfer(
        source.id,
        destination.id,
        300,
        "transfer-1",
      );
      const replay = service.transfer(
        source.id,
        destination.id,
        300,
        "transfer-1",
      );

      assert.equal(replay.id, original.id);
      assert.equal(service.getBalance(source.id).balancePaise, 700);
      assert.equal(service.getBalance(destination.id).balancePaise, 300);
    });

    it("rejects a reused transfer key with a different request hash", () => {
      const source = service.createAccount();
      const destination = service.createAccount();
      service.deposit(source.id, 1000, "fund-source");
      service.transfer(source.id, destination.id, 300, "transfer-1");

      assert.throws(
        () => service.transfer(source.id, destination.id, 301, "transfer-1"),
        (error) =>
          error instanceof AppError && error.code === APP_ERRORS.CONFLICT.code,
      );
      assert.equal(service.getBalance(source.id).balancePaise, 700);
      assert.equal(service.getBalance(destination.id).balancePaise, 300);
    });

    it("applies identical transfer requests when they use different keys", () => {
      const source = service.createAccount();
      const destination = service.createAccount();
      service.deposit(source.id, 1000, "fund-source");

      const first = service.transfer(
        source.id,
        destination.id,
        200,
        "transfer-1",
      );
      const second = service.transfer(
        source.id,
        destination.id,
        200,
        "transfer-2",
      );

      assert.notEqual(first.id, second.id);
      assert.equal(service.getBalance(source.id).balancePaise, 600);
      assert.equal(service.getBalance(destination.id).balancePaise, 400);
    });

    it("does not consume a key when funds are insufficient", () => {
      const source = service.createAccount();
      const destination = service.createAccount();

      assert.throws(
        () =>
          service.transfer(
            source.id,
            destination.id,
            100,
            "retry-after-funding",
          ),
        (error) =>
          error instanceof AppError &&
          error.code === APP_ERRORS.UNPROCESSABLE.code,
      );

      service.deposit(source.id, 100, "fund-source");
      const transfer = service.transfer(
        source.id,
        destination.id,
        100,
        "retry-after-funding",
      );

      assert.equal(transfer.kind, TRANSACTION_KIND.TRANSFER);
      assert.equal(service.getBalance(source.id).balancePaise, 0);
      assert.equal(service.getBalance(destination.id).balancePaise, 100);
    });

    it("does not consume a key when an account is missing", () => {
      const source = service.createAccount();
      service.deposit(source.id, 100, "fund-source");
      const missingDestinationId = source.id + 1;

      assert.throws(
        () =>
          service.transfer(
            source.id,
            missingDestinationId,
            100,
            "retry-after-create",
          ),
        (error) =>
          error instanceof AppError && error.code === APP_ERRORS.MISSING.code,
      );

      const destination = service.createAccount();
      assert.equal(destination.id, missingDestinationId);
      const transfer = service.transfer(
        source.id,
        destination.id,
        100,
        "retry-after-create",
      );

      assert.equal(transfer.kind, TRANSACTION_KIND.TRANSFER);
      assert.equal(service.getBalance(source.id).balancePaise, 0);
      assert.equal(service.getBalance(destination.id).balancePaise, 100);
    });

    it("allows two concurrent transfers that both fit", async () => {
      const source = service.createAccount();
      const firstDestination = service.createAccount();
      const secondDestination = service.createAccount();
      service.deposit(source.id, 500, "fund-source");

      await Promise.all([
        Promise.resolve().then(() =>
          service.transfer(source.id, firstDestination.id, 200, "parallel-1"),
        ),
        Promise.resolve().then(() =>
          service.transfer(source.id, secondDestination.id, 200, "parallel-2"),
        ),
      ]);

      assert.equal(service.getBalance(source.id).balancePaise, 100);
      assert.equal(service.getBalance(firstDestination.id).balancePaise, 200);
      assert.equal(service.getBalance(secondDestination.id).balancePaise, 200);
      assert.equal(state.database.select().from(transactions).all().length, 3);
    });

    it("keeps balances valid for concurrent transfers in both directions", async () => {
      const accountA = service.createAccount();
      const accountB = service.createAccount();
      service.deposit(accountA.id, 500, "fund-a");
      service.deposit(accountB.id, 300, "fund-b");

      await Promise.all([
        Promise.resolve().then(() =>
          service.transfer(accountA.id, accountB.id, 200, "a-to-b"),
        ),
        Promise.resolve().then(() =>
          service.transfer(accountB.id, accountA.id, 100, "b-to-a"),
        ),
      ]);

      const balanceA = service.getBalance(accountA.id).balancePaise;
      const balanceB = service.getBalance(accountB.id).balancePaise;
      assert.equal(balanceA, 400);
      assert.equal(balanceB, 400);
      assert.equal(balanceA + balanceB, 800);
    });

    it("rejects an overdraft among concurrent transfer attempts", async () => {
      const source = service.createAccount();
      const firstDestination = service.createAccount();
      const secondDestination = service.createAccount();
      service.deposit(source.id, 100, "fund-source");

      const results = await Promise.allSettled([
        Promise.resolve().then(() =>
          service.transfer(source.id, firstDestination.id, 80, "parallel-1"),
        ),
        Promise.resolve().then(() =>
          service.transfer(source.id, secondDestination.id, 80, "parallel-2"),
        ),
      ]);

      assert.equal(
        results.filter((result) => result.status === "fulfilled").length,
        1,
      );
      assert.equal(
        results.filter((result) => result.status === "rejected").length,
        1,
      );
      const refused = results.find((result) => result.status === "rejected");
      assert.equal(refused.reason.code, APP_ERRORS.UNPROCESSABLE.code);
      assert.equal(service.getBalance(source.id).balancePaise, 20);
      assert.equal(
        service.getBalance(firstDestination.id).balancePaise +
          service.getBalance(secondDestination.id).balancePaise,
        80,
      );
      assert.equal(
        service.getBalance(source.id).balancePaise +
          service.getBalance(firstDestination.id).balancePaise +
          service.getBalance(secondDestination.id).balancePaise,
        100,
      );
      assert.equal(state.database.select().from(transactions).all().length, 2);
    });
  });
});
