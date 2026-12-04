/*
  Warnings:

  - You are about to alter the column `hours` on the `bookings` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Int`.

*/
-- AlterTable
ALTER TABLE `bookings` MODIFY `hours` INTEGER NULL;
