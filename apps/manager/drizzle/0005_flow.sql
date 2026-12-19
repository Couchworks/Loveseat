CREATE TABLE `findings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_item_id` integer NOT NULL,
	`phase_run_id` integer NOT NULL,
	`run_id` integer NOT NULL,
	`loop` integer NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`severity` text NOT NULL,
	`file` text,
	`line` integer,
	`decision` text,
	`reason` text,
	FOREIGN KEY (`work_item_id`) REFERENCES `work_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`phase_run_id`) REFERENCES `phase_runs`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`run_id`) REFERENCES `runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `findings_work_item` ON `findings` (`work_item_id`);--> statement-breakpoint
CREATE TABLE `phase_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`work_item_id` integer NOT NULL,
	`phase` text NOT NULL,
	`attempt` integer DEFAULT 1 NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`step` text DEFAULT 'lead' NOT NULL,
	`loop` integer DEFAULT 0 NOT NULL,
	`note` text,
	`note_by` text,
	`skipped_reason` text,
	`decided_by` text,
	`started_at` text NOT NULL,
	`completed_at` text,
	`ended_at` text,
	FOREIGN KEY (`work_item_id`) REFERENCES `work_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `phase_runs_work_item` ON `phase_runs` (`work_item_id`);--> statement-breakpoint
ALTER TABLE `contributions` ADD `fields` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `runs` ADD `phase_run_id` integer REFERENCES phase_runs(id) ON DELETE set null;--> statement-breakpoint
ALTER TABLE `runs` ADD `role` text;--> statement-breakpoint
ALTER TABLE `runs` ADD `step` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `phase` text DEFAULT 'triage' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_items` ADD `status` text DEFAULT 'running' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_items` ADD `wait_reason` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `track` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `review_loop` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `work_items` ADD `pr_number` integer;--> statement-breakpoint
ALTER TABLE `work_items` ADD `pr_url` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `pr_merged` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Work Items from before the flow engine have no Phase Runs: done ones end at Validate, the rest wait at Triage.
UPDATE `work_items` SET
	`status` = CASE `state` WHEN 'done' THEN 'done' WHEN 'closed' THEN 'closed' WHEN 'waiting' THEN 'waiting_question' ELSE 'failed' END,
	`phase` = CASE `state` WHEN 'done' THEN 'validate' ELSE 'triage' END,
	`wait_reason` = CASE WHEN `state` IN ('open', 'running') THEN 'It was made before the flow engine. Retry to start its Triage.' END;
