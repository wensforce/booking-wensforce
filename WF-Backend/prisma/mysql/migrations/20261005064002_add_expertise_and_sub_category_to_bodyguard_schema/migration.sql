-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `expertise` JSON NULL,
    ADD COLUMN `sub_category` ENUM('armed', 'unarmed') NULL;
