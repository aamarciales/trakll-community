CREATE TABLE `finance_accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`institution` text,
	`country` text,
	`currency` text NOT NULL,
	`opening_balance` real DEFAULT 0 NOT NULL,
	`opening_balance_date` text NOT NULL,
	`archived_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_accounts_user_idx` ON `finance_accounts` (`user_id`);--> statement-breakpoint
INSERT OR IGNORE INTO `finance_accounts` (
	`id`, `user_id`, `name`, `institution`, `country`, `currency`,
	`opening_balance`, `opening_balance_date`, `created_at`, `updated_at`
)
SELECT
	COALESCE(json_extract(account.value, '$.id'), lower(hex(randomblob(16)))),
	settings.`user_id`,
	COALESCE(NULLIF(json_extract(account.value, '$.name'), ''), 'Cuenta'),
	NULL,
	NULL,
	COALESCE(json_extract(account.value, '$.currency'), 'COP'),
	COALESCE(json_extract(account.value, '$.amount'), 0),
	'2026-08-30',
	CURRENT_TIMESTAMP,
	CURRENT_TIMESTAMP
FROM `finance_settings` AS settings, json_each(settings.`value`) AS account
WHERE settings.`key` = 'capitalAccounts' AND json_valid(settings.`value`);--> statement-breakpoint
CREATE TABLE `finance_statement_imports` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`account_id` text NOT NULL,
	`institution` text,
	`file_name` text NOT NULL,
	`file_url` text,
	`period_start` text NOT NULL,
	`period_end` text NOT NULL,
	`currency` text NOT NULL,
	`opening_balance` real NOT NULL,
	`closing_balance` real NOT NULL,
	`calculated_closing_balance` real NOT NULL,
	`difference` real NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`preview_rows` text NOT NULL,
	`row_count` integer DEFAULT 0 NOT NULL,
	`created_count` integer DEFAULT 0 NOT NULL,
	`duplicate_count` integer DEFAULT 0 NOT NULL,
	`pending_count` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_statement_imports_user_idx` ON `finance_statement_imports` (`user_id`);--> statement-breakpoint
CREATE INDEX `finance_statement_imports_account_idx` ON `finance_statement_imports` (`user_id`,`account_id`);--> statement-breakpoint
CREATE TABLE `finance_transfer_matches` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`source_transaction_id` integer NOT NULL,
	`destination_transaction_id` integer NOT NULL,
	`status` text DEFAULT 'suggested' NOT NULL,
	`confidence` real DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_transfer_matches_user_idx` ON `finance_transfer_matches` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `finance_transfer_matches_pair_unique` ON `finance_transfer_matches` (`user_id`,`source_transaction_id`,`destination_transaction_id`);--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `statement_import_id` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `external_reference` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `fingerprint` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `reconciliation_status` text DEFAULT 'unreconciled' NOT NULL;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `transfer_group_id` text;--> statement-breakpoint
ALTER TABLE `finance_transactions` ADD `flow_direction` text;--> statement-breakpoint
CREATE INDEX `finance_transactions_statement_idx` ON `finance_transactions` (`user_id`,`statement_import_id`);--> statement-breakpoint
CREATE INDEX `finance_transactions_transfer_group_idx` ON `finance_transactions` (`user_id`,`transfer_group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `finance_transactions_fingerprint_unique` ON `finance_transactions` (`user_id`,`account_id`,`fingerprint`);
