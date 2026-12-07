ALTER TABLE `subscriptions` ADD COLUMN `payment_method` text;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS `member_sessions` (
  `token` text PRIMARY KEY NOT NULL,
  `whatsapp` text NOT NULL,
  `name` text NOT NULL,
  `created_at` integer NOT NULL
);
