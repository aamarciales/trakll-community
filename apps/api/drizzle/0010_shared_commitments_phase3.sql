CREATE TABLE `finance_connections` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`from_user_id` text NOT NULL,
	`to_user_id` text,
	`invite_email` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_connections_from_idx` ON `finance_connections` (`from_user_id`);--> statement-breakpoint
CREATE INDEX `finance_connections_to_idx` ON `finance_connections` (`to_user_id`);--> statement-breakpoint
CREATE INDEX `finance_connections_email_idx` ON `finance_connections` (`invite_email`);--> statement-breakpoint
CREATE TABLE `finance_shared_commitments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`created_by_user_id` text NOT NULL,
	`title` text NOT NULL,
	`due_date` text,
	`total_amount` real NOT NULL,
	`currency` text NOT NULL,
	`trm` real DEFAULT 1 NOT NULL,
	`amount_in_base` real DEFAULT 0 NOT NULL,
	`amount_in_secondary` real DEFAULT 0 NOT NULL,
	`secondary_currency` text,
	`notes` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_shared_commitments_creator_idx` ON `finance_shared_commitments` (`created_by_user_id`);--> statement-breakpoint
CREATE TABLE `finance_shared_commitment_members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`commitment_id` integer NOT NULL,
	`user_id` text NOT NULL,
	`share_amount` real NOT NULL,
	`contributed_at` text,
	`expense_transaction_id` integer,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_shared_commitment_members_commitment_idx` ON `finance_shared_commitment_members` (`commitment_id`);--> statement-breakpoint
CREATE INDEX `finance_shared_commitment_members_user_idx` ON `finance_shared_commitment_members` (`user_id`);
