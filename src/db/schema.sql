-- Balay: MySQL 8.0.16+ initial schema, based on the supplied dump.
-- Creates missing tables; does not migrate existing table definitions.
-- No records are deleted. Existing view definitions are replaced.
-- Run on the intended database only; see docs/mysql-setup.md.

CREATE DATABASE IF NOT EXISTS boarding_house_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE boarding_house_db;
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('student','landlord') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


CREATE TABLE IF NOT EXISTS `listings` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `landlord_id` bigint unsigned NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `address` varchar(500) NOT NULL,
  `city` varchar(150) NOT NULL,
  `monthly_rent` decimal(10,2) NOT NULL,
  `amenities` json NOT NULL,
  `is_available` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `listings_city_availability_rent_index` (`is_available`,`city`,`monthly_rent`),
  KEY `listings_landlord_fk` (`landlord_id`),
  CONSTRAINT `listings_landlord_fk` FOREIGN KEY (`landlord_id`) REFERENCES `users` (`id`),
  CONSTRAINT `listings_amenities_array` CHECK ((json_type(`amenities`) = _utf8mb4'ARRAY')),
  CONSTRAINT `listings_availability_boolean` CHECK (`is_available` IN (0, 1)),
  CONSTRAINT `listings_rent_positive` CHECK ((`monthly_rent` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `inquiries` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `listing_id` bigint unsigned NOT NULL,
  `student_id` bigint unsigned NOT NULL,
  `message` text NOT NULL,
  `status` enum('pending','responded','closed') NOT NULL DEFAULT 'pending',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `inquiries_listing_created_index` (`listing_id`,`created_at`),
  KEY `inquiries_student_fk` (`student_id`),
  CONSTRAINT `inquiries_listing_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `inquiries_student_fk` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tenancies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `listing_id` bigint unsigned NOT NULL,
  `tenant_id` bigint unsigned NOT NULL,
  `monthly_rent` decimal(10,2) NOT NULL,
  `start_date` date NOT NULL,
  `end_date` date DEFAULT NULL,
  `status` enum('active','ended') NOT NULL DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `tenancies_tenant_status_index` (`tenant_id`,`status`),
  KEY `tenancies_listing_fk` (`listing_id`),
  CONSTRAINT `tenancies_listing_fk` FOREIGN KEY (`listing_id`) REFERENCES `listings` (`id`),
  CONSTRAINT `tenancies_tenant_fk` FOREIGN KEY (`tenant_id`) REFERENCES `users` (`id`),
  CONSTRAINT `tenancies_dates_valid` CHECK (((`end_date` is null) or (`end_date` >= `start_date`))),
  CONSTRAINT `tenancies_rent_positive` CHECK ((`monthly_rent` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `rent_schedules` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `tenancy_id` bigint unsigned NOT NULL,
  `due_date` date NOT NULL,
  `amount_due` decimal(10,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `rent_schedules_tenancy_due_unique` (`tenancy_id`,`due_date`),
  KEY `rent_schedules_due_date_index` (`due_date`),
  CONSTRAINT `rent_schedules_tenancy_fk` FOREIGN KEY (`tenancy_id`) REFERENCES `tenancies` (`id`) ON DELETE CASCADE,
  CONSTRAINT `rent_schedules_amount_positive` CHECK ((`amount_due` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `rent_payments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `rent_schedule_id` bigint unsigned NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `payment_method` varchar(100) DEFAULT NULL,
  `reference` varchar(255) DEFAULT NULL,
  `paid_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `recorded_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `rent_payments_schedule_index` (`rent_schedule_id`),
  CONSTRAINT `rent_payments_schedule_fk` FOREIGN KEY (`rent_schedule_id`) REFERENCES `rent_schedules` (`id`) ON DELETE CASCADE,
  CONSTRAINT `rent_payments_amount_positive` CHECK ((`amount` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Create the balance view before the overdue view that depends on it.
-- Invoker security uses the querying account's permissions, not root's.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW rent_schedule_balances AS
SELECT
  schedule.id AS rent_schedule_id,
  schedule.tenancy_id,
  schedule.due_date,
  schedule.amount_due,
  COALESCE(SUM(payment.amount), 0.00) AS amount_paid,
  GREATEST(schedule.amount_due - COALESCE(SUM(payment.amount), 0.00), 0.00) AS balance_due,
  CASE
    WHEN COALESCE(SUM(payment.amount), 0.00) >= schedule.amount_due THEN 'paid'
    WHEN COALESCE(SUM(payment.amount), 0.00) > 0 THEN 'partial'
    WHEN schedule.due_date < CURRENT_DATE() THEN 'overdue'
    ELSE 'due'
  END AS payment_status
FROM rent_schedules AS schedule
LEFT JOIN rent_payments AS payment ON payment.rent_schedule_id = schedule.id
GROUP BY schedule.id, schedule.tenancy_id, schedule.due_date, schedule.amount_due;

CREATE OR REPLACE SQL SECURITY INVOKER VIEW overdue_rent AS
SELECT
  balance.rent_schedule_id,
  balance.tenancy_id,
  tenancy.tenant_id,
  tenancy.listing_id,
  balance.due_date,
  balance.amount_due,
  balance.amount_paid,
  balance.balance_due
FROM rent_schedule_balances AS balance
JOIN tenancies AS tenancy ON tenancy.id = balance.tenancy_id
WHERE balance.due_date < CURRENT_DATE()
  AND balance.balance_due > 0
  AND tenancy.status = 'active';

