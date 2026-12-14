import type { RequestHandler } from "express";
import { AppError } from "../../shared/error.js";
import {
  accountIdParamsSchema,
  createAccountRequestSchema,
  depositRequestSchema,
  idempotencyKeySchema,
  transferRequestSchema,
} from "./accounts.schema.js";
import type { createAccountsService } from "./accounts.service.js";
import { APP_ERRORS } from "../../shared/constants.js";

type AccountsService = ReturnType<typeof createAccountsService>;

const createAccountsHandler = (service: AccountsService) => {
  const create: RequestHandler = (request, response) => {
    const parsedBody = createAccountRequestSchema.safeParse(request.body ?? {});

    if (!parsedBody.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "The request body must be empty.",
      );

    const account = service.createAccount();

    response.status(201).json({
      accountId: account.id,
      balancePaise: account.balancePaise,
      createdAt: account.createdAt,
    });
  };

  const getBalance: RequestHandler = (request, response) => {
    const parsedParams = accountIdParamsSchema.safeParse(request.params);

    if (!parsedParams.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "The account ID must be a positive integer.",
      );

    const account = service.getBalance(parsedParams.data.id);

    response.status(200).json({
      accountId: account.id,
      balancePaise: account.balancePaise,
    });
  };

  const deposit: RequestHandler = (request, response) => {
    const parsedParams = accountIdParamsSchema.safeParse(request.params);
    if (!parsedParams.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "The account ID must be a positive integer.",
      );

    const parsedKey = idempotencyKeySchema.safeParse(
      request.get("Idempotency-Key"),
    );
    if (!parsedKey.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "A valid Idempotency-Key header is required.",
      );

    const parsedBody = depositRequestSchema.safeParse(request.body);
    if (!parsedBody.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "amountPaise must be a positive safe integer.",
      );

    const transaction = service.deposit(
      parsedParams.data.id,
      parsedBody.data.amountPaise,
      parsedKey.data,
    );

    response.status(201).json({
      transactionId: transaction.id,
      accountId: transaction.toAccountId,
      depositPaise: transaction.amountPaise,
      depositedAt: transaction.createdAt,
    });
  };

  const transfer: RequestHandler = (request, response) => {
    const parsedKey = idempotencyKeySchema.safeParse(
      request.get("Idempotency-Key"),
    );
    if (!parsedKey.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        "A valid Idempotency-Key header is required.",
      );

    const parsedBody = transferRequestSchema.safeParse(request.body);
    if (!parsedBody.success)
      throw new AppError(
        APP_ERRORS.INVALID_REQUEST.code,
        parsedBody.error.issues
          .map((issue) => {
            const path = issue.path.join(".");
            return path ? `${path}: ${issue.message}` : issue.message;
          })
          .join("; "),
      );

    const transaction = service.transfer(
      parsedBody.data.fromAccountId,
      parsedBody.data.toAccountId,
      parsedBody.data.amountPaise,
      parsedKey.data,
    );

    response.status(201).json({
      transactionId: transaction.id,
      fromAccountId: transaction.fromAccountId,
      toAccountId: transaction.toAccountId,
      transferPaise: transaction.amountPaise,
      transferedAt: transaction.createdAt,
    });
  };

  return { create, getBalance, deposit, transfer };
};

export { createAccountsHandler };
