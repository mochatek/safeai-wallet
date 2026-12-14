import type { RequestHandler } from "express";
import { AppError } from "../shared/error.js";
import { APP_ERRORS } from "../shared/constants.js";

const notFoundMiddleware: RequestHandler = () => {
  throw new AppError(APP_ERRORS.MISSING.code);
};

export { notFoundMiddleware };
