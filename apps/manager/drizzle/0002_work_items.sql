CREATE TABLE `contributions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`run_id` integer NOT NULL,
	`markdown` text NOT NULL,
	`outcome` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `contributions_run` ON `contributions` (`run_id`);--> statement-breakpoint
CREATE TABLE `installations` (
	`id` integer PRIMARY KEY NOT NULL,
	`account` text NOT NULL,
	`repos` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `projects` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`name` text NOT NULL,
	`repo` text NOT NULL,
	`label` text DEFAULT 'sofa' NOT NULL,
	`installation_id` integer NOT NULL,
	`default_runner_id` integer,
	`next_item_number` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`default_runner_id`) REFERENCES `runners`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `projects_key_unique` ON `projects` (`key`);--> statement-breakpoint
CREATE TABLE `questions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_item_id` integer NOT NULL,
	`run_id` integer,
	`text` text NOT NULL,
	`issue_comment_id` integer,
	`answer` text,
	`answered_by` text,
	`answered_at` text,
	`asked_at` text NOT NULL,
	FOREIGN KEY (`work_item_id`) REFERENCES `work_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `questions_work_item` ON `questions` (`work_item_id`);--> statement-breakpoint
CREATE TABLE `work_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`key` text NOT NULL,
	`project_id` integer NOT NULL,
	`issue_number` integer NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`state` text DEFAULT 'open' NOT NULL,
	`report_comment_id` integer,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `work_items_key_unique` ON `work_items` (`key`);--> statement-breakpoint
CREATE UNIQUE INDEX `work_items_issue` ON `work_items` (`project_id`,`issue_number`);--> statement-breakpoint
ALTER TABLE `runs` ADD `work_item_id` integer REFERENCES work_items(id);--> statement-breakpoint
ALTER TABLE `runs` ADD `mcp_token_hash` text;--> statement-breakpoint
CREATE INDEX `runs_work_item` ON `runs` (`work_item_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `runs_mcp_token` ON `runs` (`mcp_token_hash`);