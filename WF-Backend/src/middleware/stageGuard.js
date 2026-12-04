import { prisma } from "../config/db.js";
import AppError, { ErrorCodes } from "../utils/AppError.js";

// ─── Model + status field map ─────────────────────────────────────────────────
// Maps entity_type from JWT → Prisma model name + which field holds blocked status

const ENTITY_META = {
  bodyguard: {
    model: "bodyguard",
    blockedField: "approval_status",
    blockedValue: "blocked",
  },
  security_guard: {
    model: "securityGuard",
    blockedField: "approval_status",
    blockedValue: "blocked",
  },
  vendor: {
    model: "vendor",
    blockedField: "status",
    blockedValue: "blocked",
  },
};

// ─── stageGuard ───────────────────────────────────────────────────────────────

/**
 * Middleware factory — gate a route behind an onboarding stage requirement.
 *
 * Logic (mirrors API doc §12.3):
 *   if entity.current_stage < requiredStage - 1  →  422 STAGE_INCOMPLETE
 *
 * This allows:
 *   - re-submitting any stage already completed (current_stage >= stage)
 *   - submitting the next sequential stage (current_stage === stage - 1)
 *
 * @param {number} requiredStage  The stage number this route handles (0–10)
 *
 * @example
 * router.post('/stage/4', authenticate, stageGuard(4), bodyguardController.stage4);
 */
export const stageGuard = (requiredStage) => async (req, res, next) => {
  try {
    const { entity_type, entity_id } = req.user;
    const meta = ENTITY_META[entity_type];

    if (!meta) {
      return next(
        new AppError("Unrecognised entity type in token", 403, "FORBIDDEN"),
      );
    }

    const entity = await prisma[meta.model].findUnique({
      where: { id: entity_id },
      select: { current_stage: true, [meta.blockedField]: true },
    });

    if (!entity) {
      return next(new AppError("Account not found", 404, "NOT_FOUND"));
    }

    // Blocked check
    if (entity[meta.blockedField] === meta.blockedValue) {
      return next(
        new AppError("Your account has been blocked", 423, "ACCOUNT_BLOCKED"),
      );
    }

    // Stage gate — stage 0 always passes (requiredStage - 1 = -1)
    if (entity.current_stage < requiredStage - 1) {
      return next(
        new AppError(
          `Complete stage ${requiredStage - 1} before proceeding`,
          422,
          "STAGE_INCOMPLETE",
        ),
      );
    }

    // Attach to req so service doesn't need a second DB hit
    req.entityStage = entity.current_stage;

    next();
  } catch (err) {
    next(err);
  }
};

// ─── requireEntityType ────────────────────────────────────────────────────────

/**
 * Middleware factory — enforce that the JWT entity_type matches the route.
 * Prevents a vendor JWT from hitting bodyguard routes, etc.
 *
 * @param {'bodyguard'|'security_guard'|'vendor'|'client'} type
 *
 * @example
 * router.use(authenticate, requireEntityType('bodyguard'));
 */
export const requireEntityType = (type) => (req, res, next) => {
  if (req.user?.entity_type !== type) {
    return next(
      new AppError(
        403,
        ErrorCodes.FORBIDDEN,
        "Forbidden — wrong account type",
      ),
    );
  }
  next();
};

/**
 * Requires the client's role from the database (`clients.role`: admin | client).
 * The access token's role claim is not enough: a client must not keep admin
 * access, including every client's bookings, after the stored role changes.
 *
 * @param {'admin'|'client'} role
 */
export const requireClientRole = (role) => async (req, res, next) => {
  try {
    const clientId = req.user?.entity_id;
    if (req.user?.entity_type !== "client" || typeof clientId !== "string" || !clientId) {
      return next(
        new AppError(403, ErrorCodes.FORBIDDEN, "Forbidden — insufficient role"),
      );
    }

    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { role: true },
    });
    const actual = client?.role === "admin" ? "admin" : "client";
    if (!client || actual !== role) {
      return next(
        new AppError(403, ErrorCodes.FORBIDDEN, "Forbidden — insufficient role"),
      );
    }

    req.user.role = actual;
    return next();
  } catch (err) {
    return next(err);
  }
};
