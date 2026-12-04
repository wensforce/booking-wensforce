/*
  Warnings:

  - You are about to drop the column `price` on the `bodyguards` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `price`,
    ADD COLUMN `cost_price` INTEGER NULL,
    ADD COLUMN `selling_price` INTEGER NULL;
