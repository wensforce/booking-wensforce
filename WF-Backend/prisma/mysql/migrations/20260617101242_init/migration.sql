/*
  Warnings:

  - You are about to drop the column `device_id` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to drop the column `device_type` on the `bodyguards` table. All the data in the column will be lost.
  - You are about to alter the column `gender` on the `bodyguards` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(2))` to `Enum(EnumId(2))`.
  - You are about to drop the column `device_id` on the `security_guards` table. All the data in the column will be lost.
  - You are about to drop the column `device_type` on the `security_guards` table. All the data in the column will be lost.
  - You are about to alter the column `gender` on the `security_guards` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(3))` to `Enum(EnumId(2))`.
  - You are about to drop the column `device_id` on the `vendors` table. All the data in the column will be lost.
  - You are about to drop the column `device_type` on the `vendors` table. All the data in the column will be lost.
  - You are about to alter the column `gender` on the `vendors` table. The data in that column could be lost. The data in that column will be cast from `Enum(EnumId(4))` to `Enum(EnumId(2))`.
  - Made the column `device_type` on table `refresh_tokens` required. This step will fail if there are existing NULL values in that column.
  - Made the column `device_id` on table `refresh_tokens` required. This step will fail if there are existing NULL values in that column.
  - Made the column `device_label` on table `refresh_tokens` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE `bodyguards` DROP COLUMN `device_id`,
    DROP COLUMN `device_type`,
    MODIFY `gender` ENUM('male', 'female') NULL;

-- AlterTable
ALTER TABLE `refresh_tokens` MODIFY `device_type` ENUM('android', 'ios', 'web') NOT NULL,
    MODIFY `device_id` VARCHAR(200) NOT NULL,
    MODIFY `device_label` VARCHAR(100) NOT NULL;

-- AlterTable
ALTER TABLE `security_guards` DROP COLUMN `device_id`,
    DROP COLUMN `device_type`,
    MODIFY `gender` ENUM('male', 'female') NULL;

-- AlterTable
ALTER TABLE `vendors` DROP COLUMN `device_id`,
    DROP COLUMN `device_type`,
    MODIFY `gender` ENUM('male', 'female') NULL;
