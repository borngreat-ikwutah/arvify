DROP INDEX `credit_transactions_user_created_at_idx`;
--> statement-breakpoint
CREATE INDEX `credit_transactions_user_created_at_idx` ON `credit_transactions` (`user_id`, `created_at`);
