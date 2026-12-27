ALTER TABLE `phase_runs` ADD `starting` text;--> statement-breakpoint
ALTER TABLE `phase_runs` ADD `persona` text;--> statement-breakpoint
ALTER TABLE `phase_runs` ADD `persona_note` text;--> statement-breakpoint
ALTER TABLE `runs` ADD `persona` text;--> statement-breakpoint
ALTER TABLE `work_items` ADD `labels` text DEFAULT '[]' NOT NULL;