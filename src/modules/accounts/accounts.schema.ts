import { z } from "zod";

const createAccountRequestSchema = z.object({}).strict();

const accountIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const depositRequestSchema = z.object({
  amountPaise: z.number().int().positive(),
}).strict();

const idempotencyKeySchema = z.string().trim().min(1).max(255);

export {
  accountIdParamsSchema,
  createAccountRequestSchema,
  depositRequestSchema,
  idempotencyKeySchema,
};
