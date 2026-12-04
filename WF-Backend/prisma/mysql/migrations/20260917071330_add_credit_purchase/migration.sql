-- AlterTable
ALTER TABLE `credit_history` ADD COLUMN `amount_paid_paise` INTEGER UNSIGNED NULL,
    ADD COLUMN `payment_reference` VARCHAR(120) NULL,
    MODIFY `type` ENUM('credit_purchase', 'profile_unlock', 'browse_pagination') NOT NULL,
    MODIFY `product` ENUM('wallet', 'bodyguard', 'car', 'security_guard') NOT NULL;
