/*
  Warnings:

  - You are about to drop the column `options` on the `wishlist_items` table. All the data in the column will be lost.
  - You are about to drop the column `snapshot` on the `wishlist_items` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `wishlist_items` DROP COLUMN `options`,
    DROP COLUMN `snapshot`,
    ADD COLUMN `drop_address` VARCHAR(500) NULL,
    ADD COLUMN `km` INTEGER UNSIGNED NULL,
    ADD COLUMN `pickup_address` VARCHAR(500) NULL;
