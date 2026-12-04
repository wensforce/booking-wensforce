-- One JSON array of refresh tokens per account. One entry is one browser or phone.
ALTER TABLE `clients` ADD COLUMN `refresh_tokens` JSON NULL;
ALTER TABLE `vendors` ADD COLUMN `refresh_tokens` JSON NULL;
ALTER TABLE `bodyguards` ADD COLUMN `refresh_tokens` JSON NULL;
ALTER TABLE `security_guards` ADD COLUMN `refresh_tokens` JSON NULL;
