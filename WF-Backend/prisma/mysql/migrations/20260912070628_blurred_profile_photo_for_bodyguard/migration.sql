/*
  Warnings:

  - You are about to drop the column `photo` on the `bodyguards` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `photo`,
    ADD COLUMN `photo_blurred_key` VARCHAR(500) NULL,
    ADD COLUMN `photo_key` VARCHAR(500) NULL;
