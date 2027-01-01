CREATE TABLE `settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`default_runner_id` integer,
	FOREIGN KEY (`default_runner_id`) REFERENCES `runners`(`id`) ON UPDATE no action ON DELETE set null
);
