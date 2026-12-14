import type { createAccountsRepository } from "./accounts.repository.js";
import { AppError } from "../../shared/error.js";

type AccountsRepository = ReturnType<typeof createAccountsRepository>;

const createAccountsService = (repository: AccountsRepository) => {
  const createAccount = () => repository.createAccount();

  const getBalance = (id: number) => {
    const account = repository.findById(id);

    if (!account)
      throw new AppError(
        "NOT_FOUND",
        "No account exists with the provided ID.",
      );

    return account;
  };

  return { createAccount, getBalance };
};

export { createAccountsService };
