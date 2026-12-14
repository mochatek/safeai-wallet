import type { RequestHandler } from "express";
import { AppError } from "../../shared/error.js";
import {
  accountIdParamsSchema,
  createAccountRequestSchema,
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
      id: account.id,
      balancePaise: account.balancePaise,
      createdAt: account.createdAt.toISOString(),
    });
  };

  const getBalance: RequestHandler = (request, response) => {
    const parsedParams = accountIdParamsSchema.safeParse(request.params);

    if (!parsedParams.success)
      throw new AppError(
        "INVALID_REQUEST",
        "The account ID must be a positive integer.",
      );

    const account = service.getBalance(parsedParams.data.id);

    response.status(200).json({
      id: account.id,
      balancePaise: account.balancePaise,
    });
  };

  return { create, getBalance };
};

export { createAccountsHandler };
