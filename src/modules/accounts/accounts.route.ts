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
  router.get("/accounts/:id/balance", handler.getBalance);
  router.post("/accounts/:id/deposit", handler.deposit);
  router.post("/accounts/transfer", handler.transfer);

  return router;
};

export { createAccountsRouter };
