-- A wishlist checkout stores the same booking id and invoice number on every product row.
-- The booking row id stays unique.

-- DropIndex
DROP INDEX `bookings_booking_id_key` ON `bookings`;

-- DropIndex
DROP INDEX `bookings_invoice_no_key` ON `bookings`;

-- CreateIndex
CREATE INDEX `bookings_booking_id_idx` ON `bookings`(`booking_id`);

-- CreateIndex
CREATE INDEX `bookings_invoice_no_idx` ON `bookings`(`invoice_no`);
