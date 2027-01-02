CREATE TABLE `turns` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation` text NOT NULL,
	`position` integer NOT NULL,
	`version` integer NOT NULL,
	`updated` integer NOT NULL,
	`message` text NOT NULL,
	`photo` integer NOT NULL,
	`plan` text NOT NULL,
	`answer` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `turns_conversation_position_unique` ON `turns` (`conversation`,`position`);