import type { ErrorRequestHandler } from "express";
import type { Logger } from "pino";
import { AppError } from "../shared/error.js";
import { APP_ERRORS } from "../shared/constants.js";

const createErrorHandler =
  (logger: Logger): ErrorRequestHandler =>
  (error: Error, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    const code =
      error instanceof AppError
        ? error.code
        : APP_ERRORS.INTERNAL_SERVER_ERROR.code;

    const message = error.message || APP_ERRORS[code].message;
    const status = APP_ERRORS[code].status;

    logger.error({ err: error }, "request failed");
    response.status(status).json({
      error: {
        code,
        message,
      },
    });
  };

export { createErrorHandler };
