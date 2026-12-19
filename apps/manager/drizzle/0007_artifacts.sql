CREATE TABLE `attachments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` integer NOT NULL,
	`name` text NOT NULL,
	`url` text NOT NULL,
	`content_type` text NOT NULL,
	`size` integer NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `attachments_run_name` ON `attachments` (`run_id`,`name`);--> statement-breakpoint
ALTER TABLE `projects` ADD `previews` text DEFAULT 'build' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_items` ADD `preview_url` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `preview_source` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `preview_sha` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `preview_at` text;