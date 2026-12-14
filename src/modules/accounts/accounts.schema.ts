import { z } from "zod";

const createAccountRequestSchema = z.object({}).strict();

const accountIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const depositRequestSchema = z.object({
  amountPaise: z.number().int().positive(),
}).strict();

const idempotencyKeySchema = z.string().trim().min(1).max(255);

const transferRequestSchema = z.object({
  fromAccountId: z.number().int().positive(),
  toAccountId: z.number().int().positive(),
  amountPaise: z.number().int().positive(),
}).strict().refine(
  ({ fromAccountId, toAccountId }) => fromAccountId !== toAccountId,
  {
    path: ["toAccountId"],
    message: "Source and destination account IDs must be different.",
  },
);

export {
  accountIdParamsSchema,
  createAccountRequestSchema,
  depositRequestSchema,
  idempotencyKeySchema,
  transferRequestSchema,
};
