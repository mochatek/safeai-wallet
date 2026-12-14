import accounts from "../../db/schemas/accounts.js";
import type { WalletDatabase } from "../../db/client.js";
import { eq } from "drizzle-orm";

const createAccountsRepository = (database: WalletDatabase) => {
  const createAccount = () =>
    database.insert(accounts).values({}).returning().get();

  const findById = (id: number) =>
    database.select().from(accounts).where(eq(accounts.id, id)).get();

  return { createAccount, findById };
};

export { createAccountsRepository };
