import accounts from "../../db/schemas/accounts.js";
import transactions from "../../db/schemas/transactions.js";
import type { WalletDatabase } from "../../db/client.js";
import { and, eq, gte, sql } from "drizzle-orm";
import { AppError } from "../../shared/error.js";
import { APP_ERRORS, TRANSACTION_KIND } from "../../shared/constants.js";

const createAccountsRepository = (database: WalletDatabase) => {
  const createAccount = () =>
    database.insert(accounts).values({}).returning().get();

  const findById = (id: number) =>
    database.select().from(accounts).where(eq(accounts.id, id)).get();

  const createDeposit = (input: {
    accountId: number;
    amountPaise: number;
    idempotencyKey: string;
    requestHash: string;
  }) =>
    database.transaction(
      (tx) => {
        const existing = tx
          .select()
          .from(transactions)
          .where(eq(transactions.idempotencyKey, input.idempotencyKey))
          .get();

        if (existing) {
          if (existing.requestHash !== input.requestHash)
            throw new AppError(
              APP_ERRORS.CONFLICT.code,
              "The idempotency key was already used for a different request.",
            );

          return existing;
        }

        const account = tx
          .update(accounts)
          .set({
            balancePaise: sql<number>`${accounts.balancePaise} + ${input.amountPaise}`,
          })
          .where(eq(accounts.id, input.accountId))
          .returning()
          .get();

        if (!account)
          throw new AppError(
            APP_ERRORS.MISSING.code,
            "No account exists with the provided ID.",
          );

        const transaction = tx
          .insert(transactions)
          .values({
            idempotencyKey: input.idempotencyKey,
            requestHash: input.requestHash,
            kind: TRANSACTION_KIND.DEPOSIT,
            toAccountId: input.accountId,
            amountPaise: input.amountPaise,
          })
          .returning()
          .get();

        return transaction;
      },
      { behavior: "immediate" },
    );

  const createTransfer = (input: {
    fromAccountId: number;
    toAccountId: number;
    amountPaise: number;
    idempotencyKey: string;
    requestHash: string;
  }) =>
    database.transaction(
      (tx) => {
        const existing = tx
          .select()
          .from(transactions)
          .where(eq(transactions.idempotencyKey, input.idempotencyKey))
          .get();

        if (existing) {
          if (existing.requestHash !== input.requestHash)
            throw new AppError(
              APP_ERRORS.CONFLICT.code,
              "The idempotency key was already used for a different request.",
            );

          return existing;
        }

        const accountIds = [input.fromAccountId, input.toAccountId].sort(
          (left, right) => left - right,
        );

        for (const accountId of accountIds) {
          if (accountId === input.fromAccountId) {
            const updatedAccount = tx
              .update(accounts)
              .set({
                balancePaise: sql<number>`${accounts.balancePaise} - ${input.amountPaise}`,
              })
              .where(
                and(
                  eq(accounts.id, accountId),
                  gte(accounts.balancePaise, input.amountPaise),
                ),
              )
              .returning({ id: accounts.id })
              .get();

            if (!updatedAccount) {
              const sourceExists = tx
                .select({ id: accounts.id })
                .from(accounts)
                .where(eq(accounts.id, accountId))
                .get();

              if (!sourceExists)
                throw new AppError(
                  APP_ERRORS.MISSING.code,
                  "Source account does not exist.",
                );

              throw new AppError(
                APP_ERRORS.UNPROCESSABLE.code,
                "The source account has insufficient funds for this transfer.",
              );
            }
          } else {
            const updatedAccount = tx
              .update(accounts)
              .set({
                balancePaise: sql<number>`${accounts.balancePaise} + ${input.amountPaise}`,
              })
              .where(eq(accounts.id, accountId))
              .returning({ id: accounts.id })
              .get();

            if (!updatedAccount)
              throw new AppError(
                APP_ERRORS.MISSING.code,
                "Destination account does not exist.",
              );
          }
        }

        const transaction = tx
          .insert(transactions)
          .values({
            idempotencyKey: input.idempotencyKey,
            requestHash: input.requestHash,
            kind: TRANSACTION_KIND.TRANSFER,
            fromAccountId: input.fromAccountId,
            toAccountId: input.toAccountId,
            amountPaise: input.amountPaise,
          })
          .returning()
          .get();

        return transaction;
      },
      { behavior: "immediate" },
    );

  return { createAccount, findById, createDeposit, createTransfer };
};

export { createAccountsRepository };
