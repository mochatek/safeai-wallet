import { APP_ERRORS } from "./constants.js";

type AppErrorCode = keyof typeof APP_ERRORS;

class AppError extends Error {
  readonly code: AppErrorCode;

  constructor(code: AppErrorCode, message?: string) {
    super(message);
    this.name = "AppError";
    this.code = code;
  }
}

export { AppError };
