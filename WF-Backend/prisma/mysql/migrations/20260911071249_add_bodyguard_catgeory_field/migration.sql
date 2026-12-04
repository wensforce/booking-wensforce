-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `category` ENUM('permanent', 'event') NOT NULL DEFAULT 'permanent';
