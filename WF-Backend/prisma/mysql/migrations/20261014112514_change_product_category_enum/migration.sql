/*
  Warnings:

  - The values [subcategory] on the enum `product_categories_type` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterTable
ALTER TABLE `product_categories` MODIFY `type` ENUM('product', 'category') NOT NULL;
