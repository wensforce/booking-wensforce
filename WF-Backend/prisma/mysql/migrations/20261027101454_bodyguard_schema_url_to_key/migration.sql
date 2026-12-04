/*
  Warnings:

  - You are about to drop the column `photo_blurred_url` on the `bodyguards` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `photo_blurred_url`,
    ADD COLUMN `photo_blurred_key` VARCHAR(1000) NULL;
