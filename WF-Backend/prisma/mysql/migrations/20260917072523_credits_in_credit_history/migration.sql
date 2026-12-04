/*
  Warnings:

  - You are about to drop the column `credits_spent` on the `credit_history` table. All the data in the column will be lost.
  - Added the required column `credits` to the `credit_history` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE `credit_history` DROP COLUMN `credits_spent`,
    ADD COLUMN `credits` INTEGER NOT NULL;
