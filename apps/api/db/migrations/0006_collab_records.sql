CREATE TABLE `ai_agents` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`workspace_id` text,
	`name` text NOT NULL,
	`tagline` text DEFAULT '' NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`avatar` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`temperature` real DEFAULT 0.7 NOT NULL,
	`system_prompt` text DEFAULT '' NOT NULL,
	`instructions` text DEFAULT '[]' NOT NULL,
	`tools` text DEFAULT '[]' NOT NULL,
	`knowledge_sources` text DEFAULT '[]' NOT NULL,
	`memory_config` text DEFAULT '{}' NOT NULL,
	`evaluations_count` integer DEFAULT 0 NOT NULL,
	`last_executed_at` text,
	`last_tested_at` text,
	`last_evaluation_result` text,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_agents_owner_id_idx` ON `ai_agents` (`owner_id`);--> statement-breakpoint
CREATE INDEX `ai_agents_workspace_id_idx` ON `ai_agents` (`workspace_id`);--> statement-breakpoint
CREATE TABLE `ai_conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text DEFAULT '' NOT NULL,
	`messages` text DEFAULT '[]' NOT NULL,
	`context` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ai_conversations_owner_id_idx` ON `ai_conversations` (`owner_id`);--> statement-breakpoint
CREATE TABLE `execution_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`workflow_id` text,
	`workflow_name` text DEFAULT '' NOT NULL,
	`platform` text DEFAULT 'arvify' NOT NULL,
	`trigger` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`started_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`steps_total` integer,
	`steps_completed` integer,
	`steps_executed` integer,
	`output_data` text,
	`error_message` text,
	`input_payload` text,
	`output_payload` text,
	`node_executions` text,
	`credit_cost` integer DEFAULT 0 NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`workflow_id`) REFERENCES `workflows`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `execution_runs_owner_created_at_idx` ON `execution_runs` (`owner_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `execution_runs_workflow_id_idx` ON `execution_runs` (`workflow_id`);--> statement-breakpoint
CREATE TABLE `knowledge_docs` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`workspace_id` text,
	`title` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`markdown_content` text DEFAULT '' NOT NULL,
	`category` text DEFAULT 'runbooks' NOT NULL,
	`category_label` text DEFAULT '' NOT NULL,
	`scope` text DEFAULT 'global' NOT NULL,
	`workspace_name` text,
	`tags` text DEFAULT '[]' NOT NULL,
	`difficulty` text DEFAULT 'Beginner' NOT NULL,
	`read_time` text DEFAULT '' NOT NULL,
	`author_id` text NOT NULL,
	`author_name` text DEFAULT '' NOT NULL,
	`is_public` integer DEFAULT false NOT NULL,
	`is_starter` integer DEFAULT false NOT NULL,
	`is_demo` integer DEFAULT false NOT NULL,
	`chunks` text DEFAULT '[]' NOT NULL,
	`synced_repo_path` text,
	`key_points` text,
	`best_practices` text,
	`code_example` text,
	`suggested_tool` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	`updated_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`owner_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `knowledge_docs_owner_id_idx` ON `knowledge_docs` (`owner_id`);--> statement-breakpoint
CREATE INDEX `knowledge_docs_workspace_id_idx` ON `knowledge_docs` (`workspace_id`);--> statement-breakpoint
CREATE INDEX `knowledge_docs_is_public_idx` ON `knowledge_docs` (`is_public`);--> statement-breakpoint
CREATE TABLE `workspace_presence` (
	`workspace_id` text NOT NULL,
	`uid` text NOT NULL,
	`display_name` text DEFAULT '' NOT NULL,
	`avatar` text,
	`workflow_id` text,
	`workflow_name` text,
	`mode` text DEFAULT 'viewing' NOT NULL,
	`last_active_at` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uid`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `workspace_presence_workspace_uid_unique` ON `workspace_presence` (`workspace_id`,`uid`);--> statement-breakpoint
CREATE INDEX `workspace_presence_workspace_last_active_idx` ON `workspace_presence` (`workspace_id`,`last_active_at`);--> statement-breakpoint
CREATE TABLE `workspace_activity` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_id` text NOT NULL,
	`actor_id` text NOT NULL,
	`actor_name` text DEFAULT '' NOT NULL,
	`actor_avatar` text,
	`action` text NOT NULL,
	`target_name` text DEFAULT '' NOT NULL,
	`details` text,
	`timestamp` text DEFAULT CURRENT_TIMESTAMP NOT NULL,
	FOREIGN KEY (`workspace_id`) REFERENCES `workspaces`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `workspace_activity_workspace_timestamp_idx` ON `workspace_activity` (`workspace_id`,`timestamp`);
