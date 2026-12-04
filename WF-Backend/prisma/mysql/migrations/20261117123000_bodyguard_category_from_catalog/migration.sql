-- Bodyguard category and sub-category follow product_categories slugs.
-- Existing permanent/event and armed/unarmed values stay valid strings.
ALTER TABLE `bodyguards` MODIFY `category` VARCHAR(80) NOT NULL DEFAULT 'permanent';
ALTER TABLE `bodyguards` MODIFY `sub_category` VARCHAR(80) NULL;

ALTER TABLE `guest_bodyguards` MODIFY `category` VARCHAR(80) NOT NULL;
ALTER TABLE `guest_bodyguards` MODIFY `sub_category` VARCHAR(80) NULL;
