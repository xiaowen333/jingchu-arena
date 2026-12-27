CREATE TABLE `rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`rev` integer NOT NULL,
	`expires` integer NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rooms_expiry` ON `rooms` (`expires`);