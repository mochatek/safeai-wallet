import accounts from "../../db/schemas/accounts.js";
import transactions from "../../db/schemas/transactions.js";
import type { WalletDatabase } from "../../db/client.js";
import { eq, sql } from "drizzle-orm";
import { AppError } from "../../shared/error.js";
import {
  APP_ERRORS,
  TRANSACTION_KIND,
  TRANSACTION_STATUS,
} from "../../shared/constants.js";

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
          .select()
          .from(accounts)
          .where(eq(accounts.id, input.accountId))
          .get();

        if (!account)
          throw new AppError(
            APP_ERRORS.NOT_FOUND.code,
            "No account exists with the provided ID.",
          );

        tx.update(accounts)
          .set({
            balancePaise: sql<number>`${accounts.balancePaise} + ${input.amountPaise}`,
          })
          .where(eq(accounts.id, input.accountId))
          .run();

        const transaction = tx
          .insert(transactions)
          .values({
            idempotencyKey: input.idempotencyKey,
            requestHash: input.requestHash,
            kind: TRANSACTION_KIND.DEPOSIT,
            status: TRANSACTION_STATUS.DEPOSIT_SUCCEEDED,
            toAccountId: input.accountId,
            amountPaise: input.amountPaise,
          })
          .returning()
          .get();

        return transaction;
      },
      { behavior: "immediate" },
    );

  return { createAccount, findById, createDeposit };
};

export { createAccountsRepository };
