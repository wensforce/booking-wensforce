-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_bodyguard`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_client`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_security_guard`;

-- DropForeignKey
ALTER TABLE `refresh_tokens` DROP FOREIGN KEY `fk_rt_vendor`;

-- DropIndex
DROP INDEX `fk_rt_client` ON `refresh_tokens`;
