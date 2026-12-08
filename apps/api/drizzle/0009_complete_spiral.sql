CREATE TABLE `finance_contacts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_contacts_user_idx` ON `finance_contacts` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_split_shares` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`split_id` integer NOT NULL,
	`contact_id` integer NOT NULL,
	`amount` real NOT NULL,
	`currency` text NOT NULL,
	`settled_at` text,
	`income_transaction_id` integer,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_split_shares_split_idx` ON `finance_split_shares` (`split_id`);--> statement-breakpoint
CREATE INDEX `finance_split_shares_contact_idx` ON `finance_split_shares` (`contact_id`);--> statement-breakpoint
CREATE TABLE `finance_splits` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`total_amount` real NOT NULL,
	`currency` text NOT NULL,
	`trm` real NOT NULL,
	`amount_in_base` real NOT NULL,
	`amount_in_secondary` real NOT NULL,
	`my_share` real NOT NULL,
	`expense_transaction_id` integer,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_splits_user_idx` ON `finance_splits` (`user_id`);--> statement-breakpoint
CREATE INDEX `finance_splits_date_idx` ON `finance_splits` (`user_id`,`date`);