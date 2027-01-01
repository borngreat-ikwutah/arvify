ALTER TABLE `workflows` ADD COLUMN `workspace_id` text;
--> statement-breakpoint
ALTER TABLE `workflows` ADD COLUMN `visibility` text DEFAULT 'private' NOT NULL;
--> statement-breakpoint
CREATE INDEX `workflows_workspace_id_idx` ON `workflows` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `workflows_visibility_idx` ON `workflows` (`visibility`);
