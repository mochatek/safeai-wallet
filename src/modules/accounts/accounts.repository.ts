import accounts from "../../db/schemas/accounts.js";
import type { WalletDatabase } from "../../db/client.js";

const createAccountsRepository = (database: WalletDatabase) => {
  const createAccount = () =>
    database.insert(accounts).values({}).returning().get();

  return { createAccount };
};

export { createAccountsRepository };
