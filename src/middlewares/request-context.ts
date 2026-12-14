import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import type { Logger } from "pino";
import type { RequestHandler } from "express";
import { requestContext } from "../shared/context.js";

const createRequestContextMiddleware = (logger: Logger): RequestHandler =>
  (request, response, next) => {
    const requestId = randomUUID();
    const startedAt = performance.now();

    response.setHeader("x-request-id", requestId);
    requestContext.run({ requestId }, () => {
      response.once("finish", () => {
        logger.info(
          {
            method: request.method,
            path: request.originalUrl,
            statusCode: response.statusCode,
            durationMs: Math.round(performance.now() - startedAt),
          },
          "request completed",
        );
      });

      next();
    });
  };

export { createRequestContextMiddleware };
