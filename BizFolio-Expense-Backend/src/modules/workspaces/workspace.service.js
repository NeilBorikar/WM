import { DEFAULT_EXPENSE_CATEGORIES } from "../../config/constants.js";
import { getBusinessYear } from "../../utils/dateRange.js";
import { cleanDisplayName, normalizeCategoryName, toObjectId } from "../../utils/normalize.js";

/**
 * Workspace Service
 * Manages the Expense-app-only tenant record (`expense_workspaces`) keyed by
 * BizFolio's `ownerId`, and atomically seeds default categories on first login
 * or registration. Safe under concurrent multi-device requests.
 */
export function createWorkspaceService({ WorkspaceModel, CategoryModel, env }) {
  function formatWorkspace(doc) {
    if (!doc) return null;
    return {
      ownerId: String(doc.ownerId),
      plan: doc.plan,
      planExpiresAt: doc.planExpiresAt ?? null,
      currency: doc.currency || env.DEFAULT_CURRENCY,
      defaultSeasonYear: doc.defaultSeasonYear,
      seededCategoriesAt: doc.seededCategoriesAt ?? null,
      createdAt: doc.createdAt ?? null,
      updatedAt: doc.updatedAt ?? null,
    };
  }

  /**
   * Idempotently seeds POP, Colour, Fibre, Prabal Material, Food, Labour
   * using upsert + `$setOnInsert` so concurrent logins never trigger E11000.
   */
  async function seedDefaultCategories(ownerId, createdBy = null) {
    const ownerOid = toObjectId(ownerId);
    const creatorOid = toObjectId(createdBy) || ownerOid;

    const ops = DEFAULT_EXPENSE_CATEGORIES.map((rawName) => {
      const name = cleanDisplayName(rawName);
      const normalizedName = normalizeCategoryName(name);
      return {
        updateOne: {
          filter: { ownerId: ownerOid, normalizedName },
          update: {
            $setOnInsert: {
              ownerId: ownerOid,
              name,
              normalizedName,
              isDefault: true,
              isArchived: false,
              usageCount: 0,
              lastUsedAt: null,
              createdBy: creatorOid,
            },
          },
          upsert: true,
        },
      };
    });

    await CategoryModel.bulkWrite(ops, { ordered: false });
  }

  /**
   * Ensures an Expense workspace document exists for `ownerId` and that its
   * default categories have been seeded at least once.
   */
  async function ensureWorkspace(ownerId, createdBy = null) {
    const ownerOid = toObjectId(ownerId);
    const currentYear = getBusinessYear(new Date(), env.BUSINESS_TZ_OFFSET_MINUTES);

    const workspace = await WorkspaceModel.findOneAndUpdate(
      { ownerId: ownerOid },
      {
        $setOnInsert: {
          ownerId: ownerOid,
          defaultSeasonYear: currentYear,
          currency: env.DEFAULT_CURRENCY,
        },
        $set: { lastSyncedAt: new Date() },
      },
      { upsert: true, new: true }
    );

    if (!workspace.seededCategoriesAt) {
      await seedDefaultCategories(ownerOid, createdBy);
      const updated = await WorkspaceModel.findOneAndUpdate(
        { ownerId: ownerOid, seededCategoriesAt: null },
        { $set: { seededCategoriesAt: new Date() } },
        { new: true }
      );
      return formatWorkspace(updated || workspace);
    }

    return formatWorkspace(workspace);
  }

  async function getWorkspaceByOwner(ownerId) {
    const ownerOid = toObjectId(ownerId);
    const doc = await WorkspaceModel.findOne({ ownerId: ownerOid }).lean();
    if (!doc) return ensureWorkspace(ownerOid);
    return formatWorkspace(doc);
  }

  async function updateSettings(ownerId, updates) {
    const ownerOid = toObjectId(ownerId);
    const allowed = {};
    if (updates.defaultSeasonYear !== undefined) {
      allowed.defaultSeasonYear = updates.defaultSeasonYear;
    }

    const updated = await WorkspaceModel.findOneAndUpdate(
      { ownerId: ownerOid },
      { $set: allowed },
      { new: true }
    ).lean();

    return formatWorkspace(updated);
  }

  return {
    ensureWorkspace,
    seedDefaultCategories,
    getWorkspaceByOwner,
    updateSettings,
  };
}
