-- AlterTable
ALTER TABLE `bodyguards` ADD COLUMN `codename` VARCHAR(100) NULL,
    ADD COLUMN `pincode` INTEGER UNSIGNED NULL;

-- CreateIndex
CREATE INDEX `bodyguards_pincode_idx` ON `bodyguards`(`pincode`);
