ALTER TABLE `phase_runs` ADD `skill` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `kind` text DEFAULT 'change' NOT NULL;