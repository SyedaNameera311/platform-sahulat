CREATE TABLE `bookings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`reference` varchar(24) NOT NULL,
	`userId` int NOT NULL,
	`serviceKey` varchar(80) NOT NULL,
	`serviceName` varchar(180) NOT NULL,
	`category` varchar(120) NOT NULL,
	`providerName` varchar(160) NOT NULL,
	`city` varchar(100) NOT NULL,
	`amount` int NOT NULL,
	`scheduledFor` varchar(40) NOT NULL,
	`address` text NOT NULL,
	`notes` text NOT NULL,
	`status` enum('pending','accepted','rejected','completed') NOT NULL DEFAULT 'pending',
	`paymentMethod` enum('cash','online') NOT NULL DEFAULT 'cash',
	`paymentStatus` enum('due','paid','refunded') NOT NULL DEFAULT 'due',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bookings_id` PRIMARY KEY(`id`),
	CONSTRAINT `bookings_reference_unique` UNIQUE(`reference`)
);
--> statement-breakpoint
CREATE TABLE `provider_applications` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(160) NOT NULL,
	`email` varchar(320) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`city` varchar(100) NOT NULL,
	`category` varchar(120) NOT NULL,
	`experience` varchar(60) NOT NULL,
	`about` text NOT NULL,
	`status` enum('pending','approved','rejected') NOT NULL DEFAULT 'pending',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `provider_applications_id` PRIMARY KEY(`id`),
	CONSTRAINT `provider_applications_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
CREATE TABLE `service_listings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`serviceKey` varchar(80) NOT NULL,
	`title` varchar(180) NOT NULL,
	`category` varchar(120) NOT NULL,
	`provider` varchar(160) NOT NULL,
	`city` varchar(100) NOT NULL,
	`price` int NOT NULL,
	`duration` varchar(60) NOT NULL,
	`rating` varchar(12) NOT NULL DEFAULT '5.0',
	`reviews` int NOT NULL DEFAULT 0,
	`description` text NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `service_listings_id` PRIMARY KEY(`id`),
	CONSTRAINT `service_listings_serviceKey_unique` UNIQUE(`serviceKey`)
);
