CREATE TABLE `finance_categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`icon` text NOT NULL,
	`type` text NOT NULL,
	`is_system` integer DEFAULT false
);
--> statement-breakpoint
CREATE INDEX `finance_categories_user_idx` ON `finance_categories` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_commitment_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`commitment_id` integer NOT NULL,
	`payment_id` integer NOT NULL,
	`amount_usd` real NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_commitment_payments_commitment_idx` ON `finance_commitment_payments` (`commitment_id`);--> statement-breakpoint
CREATE TABLE `finance_debts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`creditor` text NOT NULL,
	`type` text NOT NULL,
	`original_amount` real NOT NULL,
	`current_balance` real NOT NULL,
	`currency` text NOT NULL,
	`interest_rate` real,
	`monthly_payment` real,
	`total_installments` integer,
	`paid_installments` integer,
	`next_payment_date` text,
	`notes` text,
	`is_paid` integer DEFAULT false,
	`updated_at` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_debts_user_idx` ON `finance_debts` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_goals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`target_amount` real NOT NULL,
	`current_amount` real DEFAULT 0 NOT NULL,
	`monthly_contribution` real,
	`deadline` text,
	`currency` text NOT NULL,
	`color` text NOT NULL,
	`icon` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_goals_user_idx` ON `finance_goals` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_invoice_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`invoice_id` integer NOT NULL,
	`name` text NOT NULL,
	`quantity` real NOT NULL,
	`unit_price` real NOT NULL,
	`total_price` real NOT NULL,
	`sub_category` text,
	`barcode` text
);
--> statement-breakpoint
CREATE INDEX `finance_invoice_items_invoice_idx` ON `finance_invoice_items` (`invoice_id`);--> statement-breakpoint
CREATE TABLE `finance_invoices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`transaction_id` integer NOT NULL,
	`date` text NOT NULL,
	`merchant` text NOT NULL,
	`branch` text,
	`total` real NOT NULL,
	`subtotal` real,
	`discount` real DEFAULT 0,
	`currency` text NOT NULL,
	`trm` real NOT NULL,
	`item_count` integer NOT NULL,
	`invoice_number` text,
	`payment_method` text,
	`location` text,
	`notes` text,
	`attachment_url` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_invoices_user_idx` ON `finance_invoices` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_settings` (
	`key` text NOT NULL,
	`user_id` text NOT NULL,
	`value` text
);
--> statement-breakpoint
CREATE INDEX `finance_settings_user_idx` ON `finance_settings` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_tithe_commitments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`income_transaction_id` integer NOT NULL,
	`date` text NOT NULL,
	`income_amount` real NOT NULL,
	`income_currency` text NOT NULL,
	`income_trm` real NOT NULL,
	`income_amount_base` real NOT NULL,
	`tithe_percent` real NOT NULL,
	`offering_percent` real NOT NULL,
	`tithe_amount` real NOT NULL,
	`offering_amount` real NOT NULL,
	`total_amount` real NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_tithe_commitments_user_idx` ON `finance_tithe_commitments` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_tithe_payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`amount_usd` real NOT NULL,
	`amount_cop` real,
	`currency` text DEFAULT 'USD',
	`paid_to` text NOT NULL,
	`type` text NOT NULL,
	`notes` text,
	`attachment_url` text,
	`transaction_id` integer,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_tithe_payments_user_idx` ON `finance_tithe_payments` (`user_id`);--> statement-breakpoint
CREATE TABLE `finance_transactions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`type` text NOT NULL,
	`concept` text NOT NULL,
	`category_id` integer NOT NULL,
	`amount` real NOT NULL,
	`currency` text NOT NULL,
	`trm` real NOT NULL,
	`amount_in_base` real NOT NULL,
	`amount_in_secondary` real NOT NULL,
	`notes` text,
	`attachments` text,
	`invoice_id` integer,
	`debt_id` integer,
	`is_recurring` integer DEFAULT false,
	`capital_amount` real,
	`interest_amount` real,
	`is_tithe_calculated` integer DEFAULT false,
	`tithe_exemption` text,
	`account_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_transactions_user_idx` ON `finance_transactions` (`user_id`);--> statement-breakpoint
CREATE INDEX `finance_transactions_date_idx` ON `finance_transactions` (`user_id`,`date`);