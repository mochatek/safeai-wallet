const TRANSACTION_KIND_VALUES = ["DEPOSIT", "TRANSFER"] as const;

const TRANSACTION_KIND = {
  DEPOSIT: TRANSACTION_KIND_VALUES[0],
  TRANSFER: TRANSACTION_KIND_VALUES[1],
} as const;

const APP_ERRORS = {
  NOT_FOUND: {
    code: "NOT_FOUND",
    status: 404,
    message: "The requested resource was not found.",
  },
  INVALID_REQUEST: {
    code: "INVALID_REQUEST",
    status: 400,
    message:
      "The request could not be understood or was missing required parameters.",
  },
  CONFLICT: {
    code: "CONFLICT",
    status: 409,
    message: "The request conflicts with the current state of the resource.",
  },
  INTERNAL_SERVER_ERROR: {
    code: "INTERNAL_SERVER_ERROR",
    status: 500,
    message: "An unexpected error occurred on the server.",
  },
} as const;

export {
  TRANSACTION_KIND,
  TRANSACTION_KIND_VALUES,
  APP_ERRORS,
};
