import { Router } from "express";
import { sql } from "drizzle-orm";
import type { WalletDatabase } from "../../db/client.js";

const createHealthRouter = (database: WalletDatabase) => {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.status(200).json({ status: "healthy" });
  });

  router.get("/ready", (request, response) => {
    let isReady = request.app.locals.isReady === true;

    if (isReady) {
      try {
        database.get(sql`SELECT 1`);
      } catch {
        isReady = false;
      }
    }

    response
      .status(isReady ? 200 : 503)
      .json({ status: isReady ? "ready" : "not_ready" });
  });

  return router;
};

export { createHealthRouter };
