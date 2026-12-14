CREATE TABLE `accounts` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`balance_paise` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	CONSTRAINT "accounts_balance_range_check" CHECK("balance_paise" >= 0)
);
--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT,
	`idempotency_key` text NOT NULL,
	`request_hash` text NOT NULL,
	`kind` text NOT NULL,
	`from_account_id` integer,
	`to_account_id` integer NOT NULL,
	`amount_paise` integer NOT NULL,
	`created_at` integer DEFAULT (CAST(unixepoch('subsec') * 1000 AS INTEGER)) NOT NULL,
	CONSTRAINT `fk_transactions_from_account_id_accounts_id_fk` FOREIGN KEY (`from_account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT,
	CONSTRAINT `fk_transactions_to_account_id_accounts_id_fk` FOREIGN KEY (`to_account_id`) REFERENCES `accounts`(`id`) ON DELETE RESTRICT,
	CONSTRAINT "transactions_amount_range_check" CHECK("amount_paise" > 0),
	CONSTRAINT "transactions_kind_check" CHECK("kind" IN ('DEPOSIT', 'TRANSFER')),
	CONSTRAINT "transactions_kind_from_account_check" CHECK(("kind" = 'DEPOSIT' AND "from_account_id" IS NULL) OR ("kind" = 'TRANSFER' AND "from_account_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_idempotency_key_unique` ON `transactions` (`idempotency_key`);