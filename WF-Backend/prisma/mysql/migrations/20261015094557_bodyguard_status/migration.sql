-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `status` ENUM('occupied', 'idle') NOT NULL DEFAULT 'idle';
