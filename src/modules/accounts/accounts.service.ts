import type { createAccountsRepository } from "./accounts.repository.js";

type AccountsRepository = ReturnType<typeof createAccountsRepository>;

const createAccountsService = (repository: AccountsRepository) => {
  const createAccount = () => repository.createAccount();

  return { createAccount };
};

export { createAccountsService };
