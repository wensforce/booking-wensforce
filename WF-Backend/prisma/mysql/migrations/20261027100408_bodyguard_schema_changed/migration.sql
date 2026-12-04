/*
  Warnings:

  - You are about to drop the column `photo_blurred_key` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `photo_key` on the `bodyguards` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `photo_blurred_key`,
    DROP COLUMN `photo_key`,
    ADD COLUMN `images` JSON NULL,
    ADD COLUMN `photo_blurred_url` VARCHAR(1000) NULL,
    ADD COLUMN `photo_url` VARCHAR(1000) NULL,
    ADD COLUMN `resume_url` VARCHAR(1000) NULL;
