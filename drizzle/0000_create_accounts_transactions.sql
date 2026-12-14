CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`balance_paise` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	CONSTRAINT "accounts_balance_range_check" CHECK("accounts"."balance_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`idempotency_key` text NOT NULL,
	`request_hash` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`from_account_id` integer,
	`to_account_id` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	FOREIGN KEY (`from_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE restrict,
	FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "transactions_amount_range_check" CHECK("transactions"."amount_paise" > 0),
	CONSTRAINT "transactions_status_check" CHECK("transactions"."status" IN ('DEPOSIT_SUCCEEDED', 'TRANSFER_SUCCEEDED', 'TRANSFER_INSUFFICIENT_FUNDS')),
	CONSTRAINT "transactions_kind_check" CHECK("transactions"."kind" IN ('DEPOSIT', 'TRANSFER')),
	CONSTRAINT "transactions_kind_from_account_check" CHECK(("transactions"."kind" = 'DEPOSIT' AND "transactions"."from_account_id" IS NULL) OR ("transactions"."kind" = 'TRANSFER' AND "transactions"."from_account_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_idempotency_key_unique` ON `transactions` (`idempotency_key`);