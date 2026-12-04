-- AlterTable
ALTER TABLE `clients` ADD COLUMN `role` ENUM('admin', 'client') NOT NULL DEFAULT 'client';
