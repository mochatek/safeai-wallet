const TRANSACTION_KIND_VALUES = ["DEPOSIT", "TRANSFER"] as const;

const TRANSACTION_KIND = {
  DEPOSIT: TRANSACTION_KIND_VALUES[0],
  TRANSFER: TRANSACTION_KIND_VALUES[1],
} as const;

const APP_ERRORS = {
  MISSING: {
    code: "MISSING",
    status: 404,
    message: "The requested resource was not found.",
  },
  INVALID: {
    code: "INVALID",
    status: 400,
    message:
      "The request could not be understood or was missing required parameters.",
  },
  CONFLICT: {
    code: "CONFLICT",
    status: 409,
    message: "The request conflicts with the current state of the resource.",
  },
  UNPROCESSABLE: {
    code: "UNPROCESSABLE",
    status: 422,
    message:
      "The request could not be processed due to business rule violations.",
  },
  UNEXPECTED: {
    code: "UNEXPECTED",
    status: 500,
    message: "An unexpected error occurred on the server.",
  },
} as const;

export { TRANSACTION_KIND, TRANSACTION_KIND_VALUES, APP_ERRORS };
