ALTER TABLE `projects` ADD `phase_runners` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `runs` ADD `vendor` text DEFAULT 'claude' NOT NULL;