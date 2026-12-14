import { createHash } from "node:crypto";
import type { createAccountsRepository } from "./accounts.repository.js";
import { AppError } from "../../shared/error.js";
import { APP_ERRORS, TRANSACTION_KIND } from "../../shared/constants.js";

type AccountsRepository = ReturnType<typeof createAccountsRepository>;

const createAccountsService = (repository: AccountsRepository) => {
  const createAccount = () => repository.createAccount();

  const getBalance = (id: number) => {
    const account = repository.findById(id);

    if (!account)
      throw new AppError(
        APP_ERRORS.NOT_FOUND.code,
        "No account exists with the provided ID.",
      );

    return account;
  };

  const deposit = (
    accountId: number,
    amountPaise: number,
    idempotencyKey: string,
  ) => {
    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({
          kind: TRANSACTION_KIND.DEPOSIT,
          accountId,
          amountPaise,
        }),
      )
      .digest("hex");

    return repository.createDeposit({
      accountId,
      amountPaise,
      idempotencyKey,
      requestHash,
    });
  };

  const transfer = (
    fromAccountId: number,
    toAccountId: number,
    amountPaise: number,
    idempotencyKey: string,
  ) => {
    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({
          kind: TRANSACTION_KIND.TRANSFER,
          fromAccountId,
          toAccountId,
          amountPaise,
        }),
      )
      .digest("hex");

    return repository.createTransfer({
      fromAccountId,
      toAccountId,
      amountPaise,
      idempotencyKey,
      requestHash,
    });
  };

  return { createAccount, getBalance, deposit, transfer };
};

export { createAccountsService };
