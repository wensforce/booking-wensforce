-- CreateTable
CREATE TABLE `browse_page_unlocks` (
    `id` VARCHAR(50) NOT NULL,
    `client_id` VARCHAR(50) NOT NULL,
    `sub_category_id` VARCHAR(50) NOT NULL,
    `unlocked_pages` SMALLINT UNSIGNED NOT NULL DEFAULT 1,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `browse_page_unlocks_sub_category_id_idx`(`sub_category_id`),
    UNIQUE INDEX `browse_page_unlocks_client_id_sub_category_id_key`(`client_id`, `sub_category_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `browse_page_unlocks` ADD CONSTRAINT `browse_page_unlocks_client_id_fkey` FOREIGN KEY (`client_id`) REFERENCES `clients`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `browse_page_unlocks` ADD CONSTRAINT `browse_page_unlocks_sub_category_id_fkey` FOREIGN KEY (`sub_category_id`) REFERENCES `product_categories`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
