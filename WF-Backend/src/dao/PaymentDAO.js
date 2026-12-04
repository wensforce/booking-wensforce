/**
 * @file PaymentDAO.js
 * @description Data access for `payments` (Cashfree order / session / webhook).
 */

import { BaseDao } from "./BaseDAO.js";

export class PaymentDao extends BaseDao {
  /**
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.PaymentFindUniqueArgs} [options]
   * @returns {Promise<import("@prisma/client").Payment|null>}
   */
  async findByCashfreeOrderId(cashfreeOrderId, options = {}) {
    return this.prisma.payment.findUnique({
      where: { cashfree_order_id: cashfreeOrderId },
      ...options,
    });
  }

  /**
   * @param {string} paymentId
   * @param {string} paymentSessionId
   * @param {Date} [orderExpiresAt]
   */
  async savePaymentSession(paymentId, paymentSessionId, orderExpiresAt) {
    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        payment_session_id: paymentSessionId,
        ...(orderExpiresAt ? { order_expires_at: orderExpiresAt } : {}),
      },
    });
  }

  /**
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.PaymentUpdateInput} data
   */
  async updateByCashfreeOrderId(cashfreeOrderId, data) {
    return this.prisma.payment.update({
      where: { cashfree_order_id: cashfreeOrderId },
      data,
    });
  }

  /**
   * Marks the payment paid and confirms every pending booking on it.
   *
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.PaymentUpdateInput} paymentData
   */
  async markPaidByCashfreeOrderId(cashfreeOrderId, paymentData) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { cashfree_order_id: cashfreeOrderId },
        data: {
          status: "paid",
          paid_at: new Date(),
          ...paymentData,
        },
        include: { bookings: true },
      });

      await tx.booking.updateMany({
        where: {
          payment_id: payment.id,
          status: "pending",
        },
        data: { status: "confirmed" },
      });

      const wishlistItemIds = payment.bookings
        .map((booking) => booking.wishlist_item_id)
        .filter(Boolean);
      if (wishlistItemIds.length > 0) {
        await tx.wishlistItem.updateMany({
          where: { id: { in: wishlistItemIds } },
          data: { checked_out: true },
        });
      }

      return tx.payment.findUnique({
        where: { id: payment.id },
        include: { bookings: true },
      });
    });
  }

  /**
   * Marks the payment failed and optionally cancels pending bookings.
   *
   * @param {string} cashfreeOrderId
   * @param {{ cancelBookings?: boolean, paymentData?: import("@prisma/client").Prisma.PaymentUpdateInput }} [options]
   */
  async markFailedByCashfreeOrderId(
    cashfreeOrderId,
    { cancelBookings = false, paymentData = {} } = {},
  ) {
    return this.prisma.$transaction(async (tx) => {
      const payment = await tx.payment.update({
        where: { cashfree_order_id: cashfreeOrderId },
        data: {
          status: "failed",
          ...paymentData,
        },
        include: { bookings: true },
      });

      if (cancelBookings) {
        await tx.booking.updateMany({
          where: {
            payment_id: payment.id,
            status: "pending",
          },
          data: { status: "cancelled" },
        });
      }

      return tx.payment.findUnique({
        where: { id: payment.id },
        include: { bookings: true },
      });
    });
  }
}

export default PaymentDao;
