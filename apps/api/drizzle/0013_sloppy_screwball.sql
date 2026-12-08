ALTER TABLE `invoices` ADD `tax_snapshot` text;--> statement-breakpoint
ALTER TABLE `invoices` ADD `sent_at` integer;--> statement-breakpoint
ALTER TABLE `finance_accounts` ADD `balance_checkpoint` text;