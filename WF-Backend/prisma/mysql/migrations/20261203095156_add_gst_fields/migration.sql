-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `cgst` DECIMAL(5, 2) NULL,
    ADD COLUMN `igst` DECIMAL(5, 2) NULL,
    ADD COLUMN `sgst` DECIMAL(5, 2) NULL;

-- AlterTable
ALTER TABLE `cars` ADD COLUMN `cgst` DECIMAL(5, 2) NULL,
    ADD COLUMN `igst` DECIMAL(5, 2) NULL,
    ADD COLUMN `sgst` DECIMAL(5, 2) NULL;

-- AlterTable
ALTER TABLE `guest_bodyguards` ADD COLUMN `cgst` DECIMAL(5, 2) NULL,
    ADD COLUMN `igst` DECIMAL(5, 2) NULL,
    ADD COLUMN `sgst` DECIMAL(5, 2) NULL;

-- AlterTable
ALTER TABLE `security_guards` ADD COLUMN `cgst` DECIMAL(5, 2) NULL,
    ADD COLUMN `igst` DECIMAL(5, 2) NULL,
    ADD COLUMN `sgst` DECIMAL(5, 2) NULL;
