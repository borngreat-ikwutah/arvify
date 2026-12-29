CREATE TABLE `waitlist_entries_new` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	`email` text NOT NULL,
	`plan_interest` text NOT NULL,
	`message` text NOT NULL DEFAULT '',
	`mailed_at` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
INSERT INTO `waitlist_entries_new` (`id`, `user_id`, `email`, `plan_interest`, `message`, `mailed_at`, `created_at`)
SELECT `id`, `user_id`, `email`, `plan_interest`, `message`, `mailed_at`, `created_at` FROM `waitlist_entries`;
--> statement-breakpoint
DROP TABLE `waitlist_entries`;
--> statement-breakpoint
ALTER TABLE `waitlist_entries_new` RENAME TO `waitlist_entries`;
--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_entries_email_unique` ON `waitlist_entries` (`email`);
