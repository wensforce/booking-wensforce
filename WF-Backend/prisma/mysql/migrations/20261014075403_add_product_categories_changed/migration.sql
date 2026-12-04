/*
  Warnings:

  - You are about to alter the column `sort_order` on the `product_categories` table. The data in that column could be lost. The data in that column will be cast from `UnsignedSmallInt` to `Int`.
  - You are about to drop the `product_sub_categories` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `type` to the `product_categories` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE `product_sub_categories` DROP FOREIGN KEY `product_sub_categories_category_id_fkey`;

-- AlterTable
ALTER TABLE `product_categories` ADD COLUMN `parent_id` VARCHAR(50) NULL,
    ADD COLUMN `tags` JSON NULL,
    ADD COLUMN `type` ENUM('category', 'subcategory') NOT NULL,
    MODIFY `sort_order` INTEGER NOT NULL DEFAULT 0;

-- DropTable
DROP TABLE `product_sub_categories`;

-- CreateIndex
CREATE INDEX `product_categories_type_idx` ON `product_categories`(`type`);

-- CreateIndex
CREATE INDEX `product_categories_parent_id_idx` ON `product_categories`(`parent_id`);

-- AddForeignKey
ALTER TABLE `product_categories` ADD CONSTRAINT `product_categories_parent_id_fkey` FOREIGN KEY (`parent_id`) REFERENCES `product_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
