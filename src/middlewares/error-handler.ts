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

    const isAppError = error instanceof AppError;
    const code = isAppError ? error.code : APP_ERRORS.UNEXPECTED.code;
    const message = isAppError
      ? error.message || APP_ERRORS[code].message
      : APP_ERRORS.UNEXPECTED.message;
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
