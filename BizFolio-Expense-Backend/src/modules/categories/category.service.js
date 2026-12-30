import { ERROR_CODES } from "../../config/constants.js";
import { AppError } from "../../utils/AppError.js";
import { paiseToRupees } from "../../utils/money.js";
import {
  cleanDisplayName,
  escapeRegex,
  normalizeCategoryName,
  toObjectId,
} from "../../utils/normalize.js";

/**
 * Category Service
 * Supports instant typeahead search, duplicate-proof inline creation, usage-based
 * ranking, safe renaming (with snapshot sync), and soft-archiving so historical
 * expense logs never break.
 */
export function createCategoryService({ CategoryModel, ExpenseModel }) {
  function formatCategory(doc, stats = null) {
    return {
      id: String(doc._id),
      ownerId: String(doc.ownerId),
      name: doc.name,
      isDefault: Boolean(doc.isDefault),
      isArchived: Boolean(doc.isArchived),
      usageCount: Number(doc.usageCount || 0),
      lastUsedAt: doc.lastUsedAt ?? null,
      createdAt: doc.createdAt ?? null,
      updatedAt: doc.updatedAt ?? null,
      ...(stats
        ? {
            stats: {
              expenseCount: stats.expenseCount,
              totalSpent: paiseToRupees(stats.totalPaise),
              totalSpentPaise: stats.totalPaise,
              lastExpenseDate: stats.lastExpenseDate ?? null,
            },
          }
        : {}),
    };
  }

  /**
   * Lists/searches categories for typeahead dropdowns.
   * Ranks prefix matches first, then most-used categories, then alphabetically.
   * Also returns `exactMatchExists` so the UI knows when to display `+ Add "<q>"`.
   */
  async function listCategories(
    ownerId,
    { q = "", includeArchived = false, includeStats = true, seasonYear } = {}
  ) {
    const ownerOid = toObjectId(ownerId);
    const filter = { ownerId: ownerOid };
    if (!includeArchived) filter.isArchived = false;

    const cleanQ = cleanDisplayName(q);
    const normalizedQ = normalizeCategoryName(cleanQ);
    if (cleanQ) {
      filter.normalizedName = new RegExp(escapeRegex(normalizedQ), "i");
    }

    const categories = await CategoryModel.find(filter)
      .sort({ usageCount: -1, name: 1 })
      .lean();

    if (cleanQ) {
      categories.sort((a, b) => {
        const aExact = a.normalizedName === normalizedQ ? 0 : 1;
        const bExact = b.normalizedName === normalizedQ ? 0 : 1;
        if (aExact !== bExact) return aExact - bExact;

        const aPrefix = a.normalizedName.startsWith(normalizedQ) ? 0 : 1;
        const bPrefix = b.normalizedName.startsWith(normalizedQ) ? 0 : 1;
        if (aPrefix !== bPrefix) return aPrefix - bPrefix;

        if ((b.usageCount || 0) !== (a.usageCount || 0)) {
          return (b.usageCount || 0) - (a.usageCount || 0);
        }
        return a.name.localeCompare(b.name);
      });
    }

    const statsMap = new Map();
    if (includeStats && categories.length > 0) {
      const catIds = categories.map((c) => c._id);
      const match = {
        ownerId: ownerOid,
        categoryId: { $in: catIds },
        isDeleted: false,
      };
      if (seasonYear) match.seasonYear = seasonYear;

      const agg = await ExpenseModel.aggregate([
        { $match: match },
        {
          $group: {
            _id: "$categoryId",
            expenseCount: { $sum: 1 },
            totalPaise: { $sum: "$amountPaise" },
            lastExpenseDate: { $max: "$expenseDate" },
          },
        },
      ]);

      for (const row of agg) {
        statsMap.set(String(row._id), row);
      }
    }

    const exactMatchExists = cleanQ
      ? categories.some((c) => c.normalizedName === normalizedQ && !c.isArchived)
      : false;

    const items = categories.map((cat) =>
      formatCategory(
        cat,
        includeStats
          ? statsMap.get(String(cat._id)) || {
              expenseCount: 0,
              totalPaise: 0,
              lastExpenseDate: null,
            }
          : null
      )
    );

    return {
      items,
      meta: {
        query: cleanQ || null,
        count: items.length,
        exactMatchExists,
        canCreateInline: Boolean(cleanQ && !exactMatchExists),
      },
    };
  }

  /**
   * Explicitly creates a new category. Rejects active duplicates with 409;
   * automatically restores an archived category of the same normalized name.
   */
  async function createCategory(ownerId, actorId, rawName) {
    const ownerOid = toObjectId(ownerId);
    const name = cleanDisplayName(rawName);
    const normalizedName = normalizeCategoryName(name);

    const existing = await CategoryModel.findOne({ ownerId: ownerOid, normalizedName });
    if (existing) {
      if (!existing.isArchived) {
        throw AppError.conflict(
          `Category '${existing.name}' already exists.`,
          ERROR_CODES.CONFLICT,
          { existingCategory: formatCategory(existing) }
        );
      }
      existing.isArchived = false;
      existing.name = name;
      await existing.save();
      return { category: formatCategory(existing), created: false, restored: true };
    }

    const doc = await CategoryModel.create({
      ownerId: ownerOid,
      name,
      normalizedName,
      isDefault: false,
      isArchived: false,
      usageCount: 0,
      lastUsedAt: null,
      createdBy: toObjectId(actorId) || ownerOid,
    });

    return { category: formatCategory(doc), created: true, restored: false };
  }

  /**
   * Concurrency-safe find-or-create used during inline expense logging.
   * Restores the category if it was previously archived.
   */
  async function findOrCreateByName(ownerId, actorId, rawName) {
    const ownerOid = toObjectId(ownerId);
    const name = cleanDisplayName(rawName);
    const normalizedName = normalizeCategoryName(name);

    const doc = await CategoryModel.findOneAndUpdate(
      { ownerId: ownerOid, normalizedName },
      {
        $setOnInsert: {
          ownerId: ownerOid,
          name,
          normalizedName,
          isDefault: false,
          usageCount: 0,
          createdBy: toObjectId(actorId) || ownerOid,
        },
        $set: { isArchived: false },
      },
      { upsert: true, new: true }
    );

    return doc;
  }

  async function resolveCategoryForExpense(ownerId, actorId, { categoryId, categoryName }) {
    const ownerOid = toObjectId(ownerId);

    if (categoryId) {
      const cat = await CategoryModel.findOne({
        _id: toObjectId(categoryId),
        ownerId: ownerOid,
      });
      if (!cat) {
        throw AppError.notFound("Selected expense category not found.");
      }
      if (cat.isArchived) {
        cat.isArchived = false;
        await cat.save();
      }
      return cat;
    }

    return findOrCreateByName(ownerOid, actorId, categoryName);
  }

  async function recordCategoryUsage(categoryId) {
    await CategoryModel.updateOne(
      { _id: toObjectId(categoryId) },
      { $inc: { usageCount: 1 }, $set: { lastUsedAt: new Date() } }
    );
  }

  async function getCategoryById(ownerId, categoryId) {
    const doc = await CategoryModel.findOne({
      _id: toObjectId(categoryId),
      ownerId: toObjectId(ownerId),
    }).lean();
    if (!doc) {
      throw AppError.notFound("Expense category not found.");
    }
    return formatCategory(doc);
  }

  /**
   * Renames a category and syncs `categoryNameSnapshot` across historical
   * expenses so category logs always reflect the clean new name.
   */
  async function renameCategory(ownerId, categoryId, rawName) {
    const ownerOid = toObjectId(ownerId);
    const catOid = toObjectId(categoryId);
    const name = cleanDisplayName(rawName);
    const normalizedName = normalizeCategoryName(name);

    const cat = await CategoryModel.findOne({ _id: catOid, ownerId: ownerOid });
    if (!cat) {
      throw AppError.notFound("Expense category not found.");
    }

    const collision = await CategoryModel.findOne({
      ownerId: ownerOid,
      normalizedName,
      _id: { $ne: catOid },
    }).lean();
    if (collision) {
      throw AppError.conflict(`Another category named '${collision.name}' already exists.`);
    }

    cat.name = name;
    cat.normalizedName = normalizedName;
    await cat.save();

    await ExpenseModel.updateMany(
      { ownerId: ownerOid, categoryId: catOid },
      { $set: { categoryNameSnapshot: name } }
    );

    return formatCategory(cat);
  }

  async function setArchived(ownerId, categoryId, isArchived) {
    const doc = await CategoryModel.findOneAndUpdate(
      { _id: toObjectId(categoryId), ownerId: toObjectId(ownerId) },
      { $set: { isArchived: Boolean(isArchived) } },
      { new: true }
    ).lean();
    if (!doc) {
      throw AppError.notFound("Expense category not found.");
    }
    return formatCategory(doc);
  }

  return {
    listCategories,
    createCategory,
    findOrCreateByName,
    resolveCategoryForExpense,
    recordCategoryUsage,
    getCategoryById,
    renameCategory,
    setArchived,
  };
}
