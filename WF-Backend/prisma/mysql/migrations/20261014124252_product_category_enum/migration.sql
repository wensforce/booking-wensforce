-- AlterTable
ALTER TABLE `product_categories` MODIFY `type` ENUM('product', 'category', 'sub_category') NOT NULL;
