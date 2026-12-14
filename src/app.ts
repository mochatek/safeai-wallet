import express from "express";
import type { Logger } from "pino";
import healthRouter from "./modules/health/health.route.js";
import {
  createRequestContextMiddleware,
  notFoundMiddleware,
  createErrorHandler,
} from "./middlewares/index.js";

const createApp = (logger: Logger) => {
  const app = express();

  app.use(createRequestContextMiddleware(logger));
  app.use(express.json());
  app.use(healthRouter);
  app.use(notFoundMiddleware);
  app.use(createErrorHandler(logger));

  return app;
};

export { createApp };
