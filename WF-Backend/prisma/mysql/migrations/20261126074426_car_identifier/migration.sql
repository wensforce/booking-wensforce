-- AlterTable
ALTER TABLE `cars` ADD COLUMN `Identifier` ENUM('real', 'dummy') NOT NULL DEFAULT 'real';
