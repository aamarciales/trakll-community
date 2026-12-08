CREATE TABLE `finance_ocr_scans` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`device_id` text NOT NULL,
	`user_id` text NOT NULL,
	`scan_date` text NOT NULL,
	`scanned_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `finance_ocr_scans_device_date_idx` ON `finance_ocr_scans` (`device_id`,`scan_date`);--> statement-breakpoint
CREATE INDEX `finance_ocr_scans_user_date_idx` ON `finance_ocr_scans` (`user_id`,`scan_date`);