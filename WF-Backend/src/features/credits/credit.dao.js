/**
 * @file credit.dao.js
 * @description Data access for `client_secondary` wallet and `credit_history` ledger.
 */

import crypto from "crypto";
import { BaseDao } from "../../dao/BaseDAO.js";
import { AppError, ErrorCodes } from "../../utils/AppError.js";
import { chargeInr, rupeesToPaise } from "./credit.packages.js";

/**
 * @typedef {Object} ClientSecondaryRow
 * @property {string} id
 * @property {string} client_id
 * @property {number} credits
 * @property {Date} created_at
 * @property {Date} updated_at
 */

/**
 * @typedef {Object} CreditSpendLedger
 * @property {import("@prisma/client").CreditHistoryType} type
 * @property {import("@prisma/client").CreditProduct} product
 * @property {import("@prisma/client").BodyguardCategory|null} [category]
 * @property {number|null} [page]
 * @property {import("@prisma/client").EntityType|null} [entity_type]
 * @property {string|null} [entity_id]
 * @property {string|null} [unlocked_profile_id]
 */

/**
 * Credit wallet and immutable credit history persistence.
 */
export class CreditDAO extends BaseDao {
  /**
   * @param {string} clientId
   * @param {{ page?: number; pageSize?: number }} [paging]
   */
  async getCreditHistoryForClient(clientId, paging = {}) {
    const page = Math.max(1, Number(paging.page) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(paging.pageSize) || 10));
    const where = {
      client_id: clientId,
      NOT: {
        AND: [
          { type: "credit_purchase" },
          { payment_status: { in: ["pending", "failed"] } },
        ],
      },
    };

    const [history, total] = await Promise.all([
      this.prisma.creditHistory.findMany({
        where,
        orderBy: { created_at: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.creditHistory.count({ where }),
    ]);

    return {
      history,
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    };
  }

  /**
   * All credit tiers, highest `start_range` first (small table — fetched once per request).
   *
   * @returns {Promise<{ start_range: number; end_range: number; credits: number }[]>}
   */
  async listCreditTiers() {
    return this.prisma.credit.findMany({
      orderBy: { start_range: "desc" },
      select: { start_range: true, end_range: true, credits: true },
    });
  }

  /**
   * Credit tier whose inclusive [start_range, end_range] contains `price`.
   * If tiers overlap, the one with the highest `start_range` wins.
   *
   * @param {number} price - Bodyguard selling price.
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   * @returns {Promise<{ credits: number }|null>}
   */
  async findCreditTierForPrice(price, tx) {
    const db = tx ?? this.prisma;
    return db.credit.findFirst({
      where: { start_range: { lte: price }, end_range: { gte: price } },
      orderBy: { start_range: "desc" },
      select: { credits: true },
    });
  }

  /**
   * @param {string} clientId
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   * @returns {Promise<ClientSecondaryRow|null>}
   */
  async getCreditForClient(clientId, tx) {
    const db = tx ?? this.prisma;
    return db.clientSecondary.findUnique({
      where: { client_id: clientId },
    });
  }

  /**
   * @param {string} clientId
   * @param {number} [credits=0] Leftover guest balance. New accounts get no separate default.
   * @returns {Promise<ClientSecondaryRow>}
   */
  async storeCreditForClient(clientId, credits = 0) {
    return this.create("clientSecondary", {
      id: crypto.randomUUID(),
      client_id: clientId,
      credits,
    });
  }

  /**
   * @param {string} clientId
   * @param {number} spendAmount - Positive credits to deduct.
   * @param {CreditSpendLedger} ledger
   * @param {import("@prisma/client").Prisma.TransactionClient} [tx]
   * @returns {Promise<number>} Updated wallet balance.
   */
  async debitCreditsForClient(clientId, spendAmount, ledger, tx) {
    const db = tx ?? this.prisma;

    const wallet = await db.clientSecondary.findUnique({
      where: { client_id: clientId },
    });

    if (!wallet) {
      throw new AppError(
        404,
        ErrorCodes.NOT_FOUND,
        "Credit record not found for client",
      );
    }

    if (spendAmount <= 0) {
      return wallet.credits;
    }

    if (wallet.credits < spendAmount) {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        ledger.type === "profile_unlock"
          ? "Insufficient credits to reveal this profile"
          : "Insufficient credits to load more profiles",
        {
          required: spendAmount,
          available: wallet.credits,
        },
      );
    }

    const balanceAfter = wallet.credits - spendAmount;

    await db.clientSecondary.update({
      where: { client_id: clientId },
      data: { credits: balanceAfter },
    });

    await db.creditHistory.create({
      data: {
        id: crypto.randomUUID(),
        client_id: clientId,
        credits: spendAmount,
        balance_after: balanceAfter,
        type: ledger.type,
        product: ledger.product,
        category: ledger.category ?? null,
        page: ledger.page ?? null,
        entity_type: ledger.entity_type ?? null,
        entity_id: ledger.entity_id ?? null,
        unlocked_profile_id: ledger.unlocked_profile_id ?? null,
        amount_paid_paise: null,
      },
    });

    return balanceAfter;
  }

  /**
   * True when this client has a paid credit purchase in `credit_history`.
   * Pending and failed checkouts are not purchase records.
   *
   * @param {string} clientId
   * @returns {Promise<boolean>}
   */
  async hasCreditPurchase(clientId) {
    const row = await this.prisma.creditHistory.findFirst({
      where: {
        client_id: clientId,
        type: "credit_purchase",
        payment_status: "paid",
      },
      select: { id: true },
    });
    return Boolean(row);
  }

  /**
   * Prices a pack and closes any leftover `pending` credit rows.
   * Nothing is inserted until Cashfree reports paid or failed.
   *
   * @param {object} params
   * @param {string} params.clientId
   * @param {number} params.listInr
   * @returns {Promise<{ amountPaise: number, firstPurchase: boolean }>}
   */
  async quoteCreditPurchase({ clientId, listInr }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM client_secondary WHERE client_id = ${clientId} FOR UPDATE
      `;

      const wallet = await tx.clientSecondary.findUnique({
        where: { client_id: clientId },
      });

      if (!wallet) {
        throw new AppError(
          404,
          ErrorCodes.NOT_FOUND,
          "Credit record not found for client",
        );
      }

      await tx.creditHistory.updateMany({
        where: {
          client_id: clientId,
          type: "credit_purchase",
          payment_status: "pending",
        },
        data: { payment_status: "failed" },
      });

      const paidPurchase = await tx.creditHistory.findFirst({
        where: {
          client_id: clientId,
          type: "credit_purchase",
          payment_status: "paid",
        },
        select: { id: true },
      });

      const firstPurchase = !paidPurchase;
      return {
        amountPaise: rupeesToPaise(chargeInr(listInr, firstPurchase)),
        firstPurchase,
      };
    });
  }

  /**
   * Writes a credit purchase as `paid` or `failed`. Credits the wallet only when paid.
   *
   * @param {object} params
   * @param {string} params.cashfreeOrderId
   * @param {"paid"|"failed"} params.paymentStatus
   * @param {string} [params.purchaseId]
   * @param {string} [params.clientId]
   * @param {number} [params.credits]
   * @param {number} [params.amountPaise]
   * @param {string|null} [params.paymentSessionId]
   * @param {string|null} [params.cashfreePaymentId]
   * @param {import("@prisma/client").Prisma.InputJsonValue|null} [params.webhookPayload]
   * @param {Date|null} [params.orderExpiresAt]
   * @returns {Promise<import("@prisma/client").CreditHistory>}
   */
  async settleCreditPurchase({
    cashfreeOrderId,
    paymentStatus,
    purchaseId,
    clientId,
    credits,
    amountPaise,
    paymentSessionId = null,
    cashfreePaymentId = null,
    webhookPayload = null,
    orderExpiresAt = null,
  }) {
    if (paymentStatus !== "paid" && paymentStatus !== "failed") {
      throw new AppError(
        400,
        ErrorCodes.BAD_REQUEST,
        "Credit payment must be paid or failed",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const ownerHint = clientId;
      if (ownerHint) {
        await tx.$queryRaw`
          SELECT id FROM client_secondary WHERE client_id = ${ownerHint} FOR UPDATE
        `;
      }

      const existing = await tx.creditHistory.findUnique({
        where: { cashfree_order_id: cashfreeOrderId },
      });

      if (existing?.client_id && existing.client_id !== ownerHint && ownerHint) {
        await tx.$queryRaw`
          SELECT id FROM client_secondary WHERE client_id = ${existing.client_id} FOR UPDATE
        `;
      }

      if (existing?.type === "credit_purchase" && existing.payment_status === "paid") {
        return existing;
      }

      if (existing?.type === "credit_purchase" && existing.payment_status === "failed") {
        return existing;
      }

      const ownerId = existing?.client_id ?? clientId;
      const creditCount = existing?.credits ?? credits;
      const paidPaise = existing?.amount_paid_paise ?? amountPaise;

      if (!ownerId || !creditCount || paidPaise == null || (!existing && !purchaseId)) {
        throw new AppError(
          404,
          ErrorCodes.NOT_FOUND,
          "Credit purchase not found",
        );
      }

      const wallet = await tx.clientSecondary.findUnique({
        where: { client_id: ownerId },
      });

      if (!wallet) {
        throw new AppError(
          404,
          ErrorCodes.NOT_FOUND,
          "Credit record not found for client",
        );
      }

      const balanceAfter =
        paymentStatus === "paid" ? wallet.credits + creditCount : wallet.credits;

      if (paymentStatus === "paid") {
        await tx.clientSecondary.update({
          where: { client_id: ownerId },
          data: { credits: { increment: creditCount } },
        });
      }

      if (existing) {
        return tx.creditHistory.update({
          where: { id: existing.id },
          data: {
            payment_status: paymentStatus,
            balance_after: balanceAfter,
            ...(cashfreePaymentId ? { cashfree_payment_id: cashfreePaymentId } : {}),
            ...(webhookPayload ? { cashfree_webhook_payload: webhookPayload } : {}),
          },
        });
      }

      return tx.creditHistory.create({
        data: {
          id: purchaseId,
          client_id: ownerId,
          credits: creditCount,
          balance_after: balanceAfter,
          type: "credit_purchase",
          product: "wallet",
          amount_paid_paise: paidPaise,
          cashfree_order_id: cashfreeOrderId,
          payment_session_id: paymentSessionId,
          cashfree_payment_id: cashfreePaymentId,
          payment_status: paymentStatus,
          ...(orderExpiresAt ? { order_expires_at: orderExpiresAt } : {}),
          ...(webhookPayload ? { cashfree_webhook_payload: webhookPayload } : {}),
        },
      });
    });
  }

  /**
   * @param {string} purchaseId
   * @param {import("@prisma/client").Prisma.CreditHistorySelect} [select]
   * @returns {Promise<import("@prisma/client").CreditHistory|null>}
   */
  async findCreditPurchaseById(purchaseId, select) {
    return this.prisma.creditHistory.findFirst({
      where: { id: purchaseId, type: "credit_purchase" },
      ...(select ? { select } : {}),
    });
  }

  /**
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.CreditHistorySelect} [select]
   * @returns {Promise<import("@prisma/client").CreditHistory|null>}
   */
  async findByCashfreeOrderId(cashfreeOrderId, select) {
    return this.prisma.creditHistory.findUnique({
      where: { cashfree_order_id: cashfreeOrderId },
      ...(select ? { select } : {}),
    });
  }

  /**
   * @param {string} purchaseId
   * @param {string} paymentSessionId
   * @param {Date} [orderExpiresAt]
   * @returns {Promise<import("@prisma/client").CreditHistory>}
   */
  async savePaymentSessionId(purchaseId, paymentSessionId, orderExpiresAt) {
    return this.prisma.creditHistory.update({
      where: { id: purchaseId },
      data: {
        payment_session_id: paymentSessionId,
        ...(orderExpiresAt ? { order_expires_at: orderExpiresAt } : {}),
      },
    });
  }

  /**
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.CreditHistoryUpdateInput} data
   * @returns {Promise<import("@prisma/client").CreditHistory>}
   */
  async updateByCashfreeOrderId(cashfreeOrderId, data) {
    return this.prisma.creditHistory.update({
      where: { cashfree_order_id: cashfreeOrderId },
      data,
    });
  }

  /**
   * Sets `payment_status` to `paid` and credits the wallet. No-op if already paid.
   *
   * @param {string} cashfreeOrderId
   * @param {import("@prisma/client").Prisma.CreditHistoryUpdateInput} [extra]
   * @returns {Promise<import("@prisma/client").CreditHistory>}
   */
  async fulfillCreditPurchaseByOrderId(cashfreeOrderId, extra = {}) {
    return this.prisma.$transaction(async (tx) => {
      const purchase = await tx.creditHistory.findUnique({
        where: { cashfree_order_id: cashfreeOrderId },
      });

      if (!purchase || purchase.type !== "credit_purchase") {
        throw new AppError(
          404,
          ErrorCodes.NOT_FOUND,
          "Credit purchase not found",
        );
      }

      if (purchase.payment_status === "paid") {
        return purchase;
      }

      const updatedWallet = await tx.clientSecondary.update({
        where: { client_id: purchase.client_id },
        data: { credits: { increment: purchase.credits } },
      });

      return tx.creditHistory.update({
        where: { id: purchase.id },
        data: {
          payment_status: "paid",
          balance_after: updatedWallet.credits,
          ...extra,
        },
      });
    });
  }
}
