CREATE TABLE `private_files` (
	`project_id` integer NOT NULL,
	`path` text NOT NULL,
	`size` integer NOT NULL,
	`blob_sha` text NOT NULL,
	PRIMARY KEY(`project_id`, `path`),
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
ALTER TABLE `projects` ADD `private_files` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_volume` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_count` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_bytes` integer;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_listed_at` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_listing_since` text;--> statement-breakpoint
ALTER TABLE `projects` ADD `files_list_problem` text;