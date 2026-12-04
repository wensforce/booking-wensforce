/*
  Warnings:

  - The values [user] on the enum `refresh_tokens_entity_type` will be removed. If these variants are still used in the database, this will fail.
  - The values [user] on the enum `refresh_tokens_entity_type` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterTable
ALTER TABLE `kyc` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NOT NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` MODIFY `entity_type` ENUM('bodyguard', 'security_guard', 'vendor', 'client') NOT NULL;
