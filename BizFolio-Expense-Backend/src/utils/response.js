/**
 * Standardized API response helpers so every endpoint returns a predictable shape.
 */

export function sendSuccess(res, data, { statusCode = 200, message = null, meta = null } = {}) {
  const payload = { success: true };
  if (message) payload.message = message;
  payload.data = data;
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function buildPaginationMeta({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / Math.max(limit, 1)));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}
