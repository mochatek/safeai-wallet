import pino, { type Logger } from "pino";
import type { AppConfig } from "./config.js";
import { requestContext } from "./context.js";

const createLogger = (level: AppConfig["logLevel"]): Logger =>
  pino({
    level,
    mixin: () => {
      const context = requestContext.getStore();
      return context ? { requestId: context.requestId } : {};
    },
  });

export { createLogger };
