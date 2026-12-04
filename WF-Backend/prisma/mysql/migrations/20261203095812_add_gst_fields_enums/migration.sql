/*
  Warnings:

  - You are about to alter the column `cgst` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `igst` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(47))`.
  - You are about to alter the column `sgst` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `cgst` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `igst` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(47))`.
  - You are about to alter the column `sgst` on the `cars` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `cgst` on the `guest_bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `igst` on the `guest_bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(47))`.
  - You are about to alter the column `sgst` on the `guest_bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `cgst` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.
  - You are about to alter the column `igst` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(47))`.
  - You are about to alter the column `sgst` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `Decimal(5,2)` to `Enum(EnumId(46))`.

*/
-- AlterTable
ALTER TABLE `bodyguards` MODIFY `cgst` ENUM('2.5', '6', '9', '14') NULL,
    MODIFY `igst` ENUM('5', '12', '18', '28') NULL,
    MODIFY `sgst` ENUM('2.5', '6', '9', '14') NULL;

-- AlterTable
ALTER TABLE `cars` MODIFY `cgst` ENUM('2.5', '6', '9', '14') NULL,
    MODIFY `igst` ENUM('5', '12', '18', '28') NULL,
    MODIFY `sgst` ENUM('2.5', '6', '9', '14') NULL;

-- AlterTable
ALTER TABLE `guest_bodyguards` MODIFY `cgst` ENUM('2.5', '6', '9', '14') NULL,
    MODIFY `igst` ENUM('5', '12', '18', '28') NULL,
    MODIFY `sgst` ENUM('2.5', '6', '9', '14') NULL;

-- AlterTable
ALTER TABLE `security_guards` MODIFY `cgst` ENUM('2.5', '6', '9', '14') NULL,
    MODIFY `igst` ENUM('5', '12', '18', '28') NULL,
    MODIFY `sgst` ENUM('2.5', '6', '9', '14') NULL;
