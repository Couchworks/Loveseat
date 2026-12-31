ALTER TABLE `installations` ADD `public` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `projects` ADD `private_attachments` integer DEFAULT false NOT NULL;