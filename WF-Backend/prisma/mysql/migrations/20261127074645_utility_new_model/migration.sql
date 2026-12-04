-- CreateTable
CREATE TABLE `utility` (
    `id` VARCHAR(50) NOT NULL,
    `item` ENUM('booking_percentage', 'sales_ops', 'admin') NOT NULL,
    `item_type` VARCHAR(50) NOT NULL,
    `value` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `utility_item_key`(`item`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
