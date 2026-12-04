/*
  Warnings:

  - You are about to alter the column `cgst` on the `bookings` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(32))` to `UnsignedInt`.
  - You are about to alter the column `igst` on the `bookings` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(34))` to `UnsignedInt`.
  - You are about to alter the column `sgst` on the `bookings` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(36))` to `UnsignedInt`.
  - You are about to alter the column `cgst` on the `payments` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(25))` to `UnsignedInt`.
  - You are about to alter the column `igst` on the `payments` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(26))` to `UnsignedInt`.
  - You are about to alter the column `sgst` on the `payments` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(28))` to `UnsignedInt`.

*/
-- AlterTable
ALTER TABLE `bookings` MODIFY `cgst` INTEGER UNSIGNED NULL,
    MODIFY `igst` INTEGER UNSIGNED NULL,
    MODIFY `sgst` INTEGER UNSIGNED NULL;

-- AlterTable
ALTER TABLE `payments` MODIFY `cgst` INTEGER UNSIGNED NULL,
    MODIFY `igst` INTEGER UNSIGNED NULL,
    MODIFY `sgst` INTEGER UNSIGNED NULL;
