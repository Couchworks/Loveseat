ALTER TABLE `runners` ADD `volume_name` text;--> statement-breakpoint
-- Runners signed in before volume names were stored keep the volume named after their id.
UPDATE `runners` SET `volume_name` = 'sofa-lite-claude-' || `id` WHERE `auth_kind` = 'subscription';
