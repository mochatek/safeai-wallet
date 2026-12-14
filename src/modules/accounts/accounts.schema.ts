import { z } from "zod";

const createAccountRequestSchema = z.object({}).strict();

const accountIdParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export { accountIdParamsSchema, createAccountRequestSchema };
