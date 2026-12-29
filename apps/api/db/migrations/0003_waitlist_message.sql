ALTER TABLE `waitlist_entries` ADD COLUMN `message` text NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE `waitlist_entries` ADD COLUMN `mailed_at` text;
