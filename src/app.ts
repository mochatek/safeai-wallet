import express from "express";
import type { Logger } from "pino";
import { createAccountsRouter } from "./modules/accounts/accounts.route.js";
import { createHealthRouter } from "./modules/health/health.route.js";
import type { WalletDatabase } from "./db/client.js";
import {
  createRequestContextMiddleware,
  notFoundMiddleware,
  createErrorHandler,
} from "./middlewares/index.js";

const createApp = (logger: Logger, database: WalletDatabase) => {
  const app = express();
  app.locals.isReady = false;

  app.use(createRequestContextMiddleware(logger));
  app.use(express.json());
  app.use(createAccountsRouter(database));
  app.use(createHealthRouter(database));
  app.use(notFoundMiddleware);
  app.use(createErrorHandler(logger));

  return app;
};

export { createApp };
