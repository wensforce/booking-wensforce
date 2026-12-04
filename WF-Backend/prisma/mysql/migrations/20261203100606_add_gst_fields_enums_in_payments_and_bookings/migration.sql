-- AlterTable
ALTER TABLE `bookings` ADD COLUMN `cgst` ENUM('2.5', '6', '9', '14') NULL,
    ADD COLUMN `igst` ENUM('5', '12', '18', '28') NULL,
    ADD COLUMN `sgst` ENUM('2.5', '6', '9', '14') NULL;

-- AlterTable
ALTER TABLE `payments` ADD COLUMN `cgst` ENUM('2.5', '6', '9', '14') NULL,
    ADD COLUMN `igst` ENUM('5', '12', '18', '28') NULL,
    ADD COLUMN `sgst` ENUM('2.5', '6', '9', '14') NULL;
