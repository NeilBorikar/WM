import bcrypt from "bcrypt";
import { ERROR_CODES, ROLES } from "../../config/constants.js";
import {
  BIZFOLIO_USER_AUTH_PROJECTION,
  BIZFOLIO_USER_PUBLIC_PROJECTION,
} from "../../models/bizfolio/user.model.js";
import { AppError } from "../../utils/AppError.js";
import { signExpenseToken } from "../../utils/jwt.js";
import { normalizePhone, toObjectId } from "../../utils/normalize.js";

/**
 * Strips all non-identity fields before returning any user profile.
 * Guarantees BizFolio's `plan`, `planExpiresAt`, `billing`, `purchaseToken`,
 * and `password` never leak into Expense API responses.
 */
function sanitizeBizFolioUser(userDoc) {
  return {
    id: String(userDoc._id),
    name: userDoc.name,
    workshopName: userDoc.workshopName,
    phone: userDoc.phone,
    role: userDoc.role,
    location: {
      area: userDoc.location?.area ?? null,
      city: userDoc.location?.city ?? null,
    },
    ownerId: userDoc.ownerId ? String(userDoc.ownerId) : null,
    isActive: Boolean(userDoc.isActive),
    createdAt: userDoc.createdAt ?? null,
  };
}

function isPastScheduledDeletion(userDoc) {
  return Boolean(
    userDoc?.deletionScheduledFor && new Date() >= new Date(userDoc.deletionScheduledFor)
  );
}

/**
 * Auth Service (Option C Omnichannel Integration)
 *
 * - Reads identity live from BizFolio `users` (no duplicate user/manager tables).
 * - Never copies or reads BizFolio's `plan` / `billing` / Razorpay / Play fields.
 * - Never locks managers out when the owner's BizFolio PRO plan expires!
 * - Proxies brand-new registrations to BizFolio `POST /api/auth/register` so
 *   BizFolio remains the sole writer of user accounts.
 */
export function createAuthService({
  BizFolioUserModel,
  bizfolioClient,
  workspaceService,
  jwtConfig,
}) {
  async function assertOwnerHealthy(ownerId) {
    const ownerOid = toObjectId(ownerId);
    if (!ownerOid) {
      throw AppError.forbidden(
        "Could not resolve workshop owner account.",
        ERROR_CODES.OWNER_NOT_FOUND
      );
    }

    const owner = await BizFolioUserModel.findById(
      ownerOid,
      BIZFOLIO_USER_PUBLIC_PROJECTION
    ).lean();

    if (!owner) {
      throw AppError.unauthorized(
        "The workshop owner's BizFolio account no longer exists. Your expense records remain preserved safely.",
        ERROR_CODES.OWNER_DELETED
      );
    }

    if (isPastScheduledDeletion(owner)) {
      throw AppError.unauthorized(
        "The workshop owner's BizFolio account has passed its deletion window.",
        ERROR_CODES.OWNER_DELETED
      );
    }

    if (!owner.isActive) {
      throw AppError.forbidden(
        "Your workshop owner's account is currently inactive.",
        ERROR_CODES.OWNER_INACTIVE
      );
    }

    return owner;
  }

  /**
   * "Login with BizFolio" — verifies phone + password live against BizFolio `users`.
   * Note: Explicitly distinguishes unregistered phone (404 USER_NOT_REGISTERED_ON_BIZFOLIO)
   * from wrong password (401 INVALID_CREDENTIALS) so the UI can guide unregistered
   * users straight to Registration. Protected by strict `authLimiter`.
   */
  async function loginWithBizFolio({ phone, password }) {
    const cleanPhone = normalizePhone(phone);

    const userDoc = await BizFolioUserModel.findOne(
      { phone: cleanPhone },
      BIZFOLIO_USER_AUTH_PROJECTION
    ).lean();

    if (!userDoc) {
      throw new AppError(
        404,
        "No BizFolio account found for this mobile number. Please register first.",
        ERROR_CODES.USER_NOT_REGISTERED_ON_BIZFOLIO
      );
    }

    if (!userDoc.isActive) {
      throw AppError.forbidden(
        "Your BizFolio account has been deactivated. Contact your workshop owner.",
        ERROR_CODES.ACCOUNT_INACTIVE
      );
    }

    if (isPastScheduledDeletion(userDoc)) {
      throw AppError.unauthorized(
        "This BizFolio account has been deleted.",
        ERROR_CODES.ACCOUNT_DELETED
      );
    }

    const passwordMatches = await bcrypt.compare(password, userDoc.password || "");
    if (!passwordMatches) {
      throw AppError.unauthorized(
        "Invalid mobile number or password.",
        ERROR_CODES.INVALID_CREDENTIALS
      );
    }

    let ownerId = userDoc._id;
    let ownerProfile = null;
    if (userDoc.role === ROLES.MANAGER) {
      ownerProfile = await assertOwnerHealthy(userDoc.ownerId);
      ownerId = ownerProfile._id;
    }

    // Lazily initialize Expense workspace & idempotently seed 6 default categories
    const workspace = await workspaceService.ensureWorkspace(ownerId, userDoc._id);

    const token = signExpenseToken(
      { userId: userDoc._id, ownerId, role: userDoc.role },
      jwtConfig
    );

    return {
      token,
      user: sanitizeBizFolioUser(userDoc),
      owner: ownerProfile ? sanitizeBizFolioUser(ownerProfile) : sanitizeBizFolioUser(userDoc),
      workspace,
    };
  }

  /**
   * Registers a brand-new owner via BizFolio's `POST /api/auth/register` API
   * (single source of truth — zero dual-writes!), then initializes their Expense
   * workspace and seeds the 6 default categories.
   */
  async function registerViaBizFolio(payload) {
    const cleanPayload = {
      name: payload.name,
      workshopName: payload.workshopName,
      phone: normalizePhone(payload.phone),
      password: payload.password,
      area: payload.area,
      city: payload.city,
    };

    const createdUser = await bizfolioClient.registerOwner(cleanPayload);
    const workspace = await workspaceService.ensureWorkspace(createdUser._id, createdUser._id);

    const token = signExpenseToken(
      {
        userId: createdUser._id,
        ownerId: createdUser._id,
        role: createdUser.role || ROLES.OWNER,
      },
      jwtConfig
    );

    return {
      token,
      user: sanitizeBizFolioUser(createdUser),
      owner: sanitizeBizFolioUser(createdUser),
      workspace,
    };
  }

  /**
   * Called by `authenticate` middleware on every protected request.
   * Ensures deleted/deactivated accounts are rejected in real time while
   * intentionally ignoring BizFolio PRO plan status.
   */
  async function resolveActiveSession(userId) {
    const userOid = toObjectId(userId);
    if (!userOid) {
      throw AppError.unauthorized("Invalid session user identifier.");
    }

    const userDoc = await BizFolioUserModel.findById(
      userOid,
      BIZFOLIO_USER_PUBLIC_PROJECTION
    ).lean();

    if (!userDoc || !userDoc.isActive) {
      throw AppError.unauthorized(
        "Account not found or deactivated on BizFolio.",
        ERROR_CODES.ACCOUNT_INACTIVE
      );
    }

    if (isPastScheduledDeletion(userDoc)) {
      throw AppError.unauthorized(
        "Your BizFolio account has been permanently deleted.",
        ERROR_CODES.ACCOUNT_DELETED
      );
    }

    let ownerId = userDoc._id;
    if (userDoc.role === ROLES.MANAGER) {
      const ownerDoc = await assertOwnerHealthy(userDoc.ownerId);
      ownerId = ownerDoc._id;
    }

    const workspace = await workspaceService.ensureWorkspace(ownerId, userDoc._id);

    return {
      user: sanitizeBizFolioUser(userDoc),
      ownerId: String(ownerId),
      workspace,
    };
  }

  /**
   * Live team directory read straight from BizFolio `users` (owner + managers).
   * Zero stale copies, zero billing/payment fields exposed.
   */
  async function getTeamMembers(ownerId) {
    const ownerOid = toObjectId(ownerId);
    const [ownerDoc, managerDocs] = await Promise.all([
      BizFolioUserModel.findById(ownerOid, BIZFOLIO_USER_PUBLIC_PROJECTION).lean(),
      BizFolioUserModel.find(
        { ownerId: ownerOid, role: ROLES.MANAGER },
        BIZFOLIO_USER_PUBLIC_PROJECTION
      )
        .sort({ createdAt: 1 })
        .lean(),
    ]);

    return {
      owner: ownerDoc ? sanitizeBizFolioUser(ownerDoc) : null,
      managers: managerDocs.map(sanitizeBizFolioUser),
      totalMembers: (ownerDoc ? 1 : 0) + managerDocs.length,
    };
  }

  return {
    loginWithBizFolio,
    registerViaBizFolio,
    resolveActiveSession,
    getTeamMembers,
  };
}
