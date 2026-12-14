import type { Server } from "node:http";
import { createApp } from "./app.js";
import { config } from "./shared/config.js";
import { createLogger } from "./shared/logger.js";
import { createDatabase } from "./db/client.js";

const logger = createLogger(config.logLevel);

try {
  const { client, database } = createDatabase(config.databasePath);

  const app = createApp(logger, database);

  const server: Server = app.listen(config.port, "0.0.0.0", () => {
    app.locals.isReady = true;
    logger.info({ env: config.nodeEnv, port: config.port }, "server listening");
  });

  let isShuttingDown = false;

  const shutdown = async (signal: string, exitCode = 0) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    app.locals.isReady = false;

    logger.info({ signal }, "Shutdown initiated");

    const forceExitTimer = setTimeout(() => {
      logger.error(
        { timeout: config.shutdownTimeoutMs },
        "Graceful shutdown timed out; forcing exit",
      );
      process.exit(1);
    }, config.shutdownTimeoutMs).unref();

    try {
      server.closeIdleConnections();

      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      logger.info("HTTP server closed");

      client.close();
      logger.info("Database connection closed");

      clearTimeout(forceExitTimer);
      logger.flush(() => {
        process.exit(exitCode);
      });
    } catch (err) {
      logger.fatal({ err }, "Error during graceful shutdown");
      logger.flush(() => {
        process.exit(1);
      });
    }
  };

  process.once("SIGINT", () => void shutdown("SIGINT", 0));
  process.once("SIGTERM", () => void shutdown("SIGTERM", 0));

  process.once("uncaughtException", (err) => {
    logger.fatal({ err }, "Uncaught exception");
    void shutdown("uncaughtException", 1);
  });

  process.once("unhandledRejection", (reason) => {
    logger.fatal({ err: reason }, "Unhandled promise rejection");
    void shutdown("unhandledRejection", 1);
  });

  server.on("error", (err) => {
    logger.fatal({ err }, "HTTP server error");
    void shutdown("serverError", 1);
  });
} catch (err) {
  logger.fatal({ err }, "server startup failed");
  logger.flush(() => {
    process.exit(1);
  });
}
