CREATE TABLE `activities` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text NOT NULL,
	`name` text NOT NULL,
	`color` text NOT NULL,
	`weekly_goal_seconds` integer,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `activities_owner_idx` ON `activities` (`owner_user_id`);--> statement-breakpoint
CREATE TABLE `activity_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text NOT NULL,
	`activity_id` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`paused_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`activity_id`) REFERENCES `activities`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `activity_entries_owner_idx` ON `activity_entries` (`owner_user_id`);--> statement-breakpoint
CREATE INDEX `activity_entries_activity_idx` ON `activity_entries` (`activity_id`);--> statement-breakpoint
CREATE INDEX `activity_entries_running_idx` ON `activity_entries` (`owner_user_id`,`ended_at`);