/*
  Warnings:

  - You are about to drop the column `payment_reference` on the `credit_history` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[cashfree_order_id]` on the table `credit_history` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE `credit_history` DROP COLUMN `payment_reference`,
    ADD COLUMN `cashfree_order_id` VARCHAR(100) NULL,
    ADD COLUMN `cashfree_payment_id` VARCHAR(100) NULL,
    ADD COLUMN `payment_session_id` VARCHAR(255) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `credit_history_cashfree_order_id_key` ON `credit_history`(`cashfree_order_id`);
