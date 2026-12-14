import { Router } from "express";
import type { WalletDatabase } from "../../db/client.js";
import { createAccountsHandler } from "./accounts.handler.js";
import { createAccountsRepository } from "./accounts.repository.js";
import { createAccountsService } from "./accounts.service.js";

const createAccountsRouter = (database: WalletDatabase) => {
  const repository = createAccountsRepository(database);
  const service = createAccountsService(repository);
  const handler = createAccountsHandler(service);
  const router = Router();

  router.post("/accounts", handler.create);

  return router;
};

export { createAccountsRouter };
