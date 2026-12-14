import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import accounts from "./accounts.js";
import {
  TRANSACTION_KIND,
  TRANSACTION_KIND_VALUES,
  TRANSACTION_STATUS_VALUES,
} from "../../shared/constants.js";

const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    requestHash: text("request_hash").notNull(),
    kind: text("kind", {
      enum: TRANSACTION_KIND_VALUES,
    }).notNull(),
    status: text("status", {
      enum: TRANSACTION_STATUS_VALUES,
    }).notNull(),
    fromAccountId: integer("from_account_id").references(() => accounts.id, {
      onDelete: "restrict",
    }),
    toAccountId: integer("to_account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "restrict" }),
    amountPaise: integer("amount_paise").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(CAST(unixepoch('subsec') * 1000 AS INTEGER))`),
  },
  (table) => [
    check("transactions_amount_range_check", sql`${table.amountPaise} > 0`),
    check(
      "transactions_status_check",
      sql`${table.status} IN (${sql.raw(
        TRANSACTION_STATUS_VALUES.map((status) => `'${status}'`).join(", "),
      )})`,
    ),
    check(
      "transactions_kind_check",
      sql`${table.kind} IN (${sql.raw(
        TRANSACTION_KIND_VALUES.map((kind) => `'${kind}'`).join(", "),
      )})`,
    ),
    check(
      "transactions_kind_from_account_check",
      sql`(${table.kind} = ${sql.raw(`'${TRANSACTION_KIND.DEPOSIT}'`)} AND ${table.fromAccountId} IS NULL) OR (${table.kind} = ${sql.raw(`'${TRANSACTION_KIND.TRANSFER}'`)} AND ${table.fromAccountId} IS NOT NULL)`,
    ),
  ],
);

export default transactions;
