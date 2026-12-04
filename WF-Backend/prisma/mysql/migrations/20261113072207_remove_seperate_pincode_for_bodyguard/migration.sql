/*
  Warnings:

  - You are about to drop the column `pincode` on the `bodyguards` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX `bodyguards_pincode_idx` ON `bodyguards`;

-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `pincode`;
