-- DropForeignKey
ALTER TABLE `credit_history` DROP FOREIGN KEY `credit_history_unlocked_profile_id_fkey`;

-- DropIndex
DROP INDEX `credit_history_unlocked_profile_id_key` ON `credit_history`;
