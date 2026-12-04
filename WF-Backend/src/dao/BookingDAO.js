/**
 * @file BookingDAO.js
 * @description Data access for `bookings` table.
 */

import { BaseDao } from "./BaseDAO.js";

/** @type {import("@prisma/client").Prisma.BookingInclude} */
const WITH_PAYMENT = { payment: true };

export class BookingDao extends BaseDao {
  /**
   * Creates a Payment plus Booking (and optionally checks out a wishlist line)
   * in one transaction.
   *
   * @param {{
   *   payment: import("@prisma/client").Prisma.PaymentCreateInput,
   *   booking: import("@prisma/client").Prisma.BookingUncheckedCreateInput,
   *   wishlistItemId?: string,
   * }} args
   * @returns {Promise<import("@prisma/client").Booking>}
   */
  async createWithPayment({ payment, booking, wishlistItemId }) {
    return this.prisma.$transaction(async (tx) => {
      const createdPayment = await tx.payment.create({ data: payment });
      return tx.booking.create({
        data: {
          ...booking,
          payment_id: createdPayment.id,
        },
        include: WITH_PAYMENT,
      });
    });
  }

  /**
   * One Payment covering many bookings (wishlist checkout-all).
   *
   * @param {{
   *   payment: import("@prisma/client").Prisma.PaymentCreateInput,
   *   lines: {
   *     booking: import("@prisma/client").Prisma.BookingUncheckedCreateInput,
   *     wishlistItemId?: string,
   *   }[],
   * }} args
   * @returns {Promise<import("@prisma/client").Booking[]>}
   */
  async createManyWithPayment({ payment, lines }) {
    return this.prisma.$transaction(async (tx) => {
      const createdPayment = await tx.payment.create({ data: payment });
      const bookings = [];

      for (const line of lines) {
        const createdBooking = await tx.booking.create({
          data: {
            ...line.booking,
            payment_id: createdPayment.id,
          },
          include: WITH_PAYMENT,
        });
        bookings.push(createdBooking);
      }

      return bookings;
    });
  }

  /**
   * @param {string} clientId
   * @param {import("@prisma/client").Prisma.BookingOrderByWithRelationInput} [orderBy]
   * @returns {Promise<import("@prisma/client").Booking[]>}
   */
  async findByClientId(clientId, orderBy = { created_at: "desc" }) {
    return this.prisma.booking.findMany({
      where: { client_id: clientId },
      orderBy,
      include: WITH_PAYMENT,
    });
  }

  /**
   * @param {import("@prisma/client").Prisma.BookingWhereInput} where
   * @returns {Promise<number>}
   */
  async countForClient(where) {
    return this.prisma.booking.count({ where });
  }

  /**
   * Paginated bookings for a client.
   *
   * @param {import("@prisma/client").Prisma.BookingWhereInput} where
   * @param {{ skip: number; take: number; orderBy?: import("@prisma/client").Prisma.BookingOrderByWithRelationInput }} options
   * @returns {Promise<import("@prisma/client").Booking[]>}
   */
  async findPageForClient(where, { skip, take, orderBy = { created_at: "desc" } }) {
    return this.prisma.booking.findMany({
      where,
      skip,
      take,
      orderBy,
      include: WITH_PAYMENT,
    });
  }

  /**
   * @param {string[]} wishlistItemIds
   * @returns {Promise<import("@prisma/client").Booking[]>}
   */
  async findByWishlistItemIds(wishlistItemIds) {
    if (!wishlistItemIds.length) return [];
    return this.prisma.booking.findMany({
      where: { wishlist_item_id: { in: wishlistItemIds } },
      include: WITH_PAYMENT,
    });
  }

  /**
   * @param {string} wishlistItemId
   * @returns {Promise<import("@prisma/client").Booking|null>}
   */
  async findByWishlistItemId(wishlistItemId) {
    return this.prisma.booking.findUnique({
      where: { wishlist_item_id: wishlistItemId },
      include: WITH_PAYMENT,
    });
  }

  /**
   * @param {string} bookingId
   * @returns {Promise<import("@prisma/client").Booking|null>}
   */
  async findBookingById(bookingId) {
    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: WITH_PAYMENT,
    });
  }

  /**
   * @param {string} bookingId
   * @param {import("@prisma/client").Prisma.BookingUpdateInput} data
   * @returns {Promise<import("@prisma/client").Booking>}
   */
  async updateBookingById(bookingId, data) {
    return this.prisma.booking.update({
      where: { id: bookingId },
      data,
      include: WITH_PAYMENT,
    });
  }
}

export default BookingDao;
