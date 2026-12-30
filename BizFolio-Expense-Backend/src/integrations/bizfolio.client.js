import { ERROR_CODES } from "../config/constants.js";
import { AppError } from "../utils/AppError.js";

/**
 * Resilient HTTP client for the upstream BizFolio API.
 * Used exclusively to proxy brand-new user registration (`POST /api/auth/register`)
 * so BizFolio remains the single source of truth for user creation, password
 * hashing, and phone uniqueness — eliminating dual-write divergence.
 */
export function createBizFolioClient({ baseUrl, timeoutMs = 25000, fetchImpl = fetch, logger }) {
  const cleanBase = String(baseUrl).replace(/\/+$/, "");

  async function registerOwner({ name, workshopName, phone, password, area, city }) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchImpl(`${cleanBase}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, workshopName, phone, password, area, city }),
        signal: controller.signal,
      });

      const body = await response.json().catch(() => ({}));

      if (response.status === 409) {
        throw AppError.conflict(
          body?.message ||
            "This mobile number is already registered on BizFolio. Please use 'Login with BizFolio'.",
          ERROR_CODES.CONFLICT
        );
      }

      if (response.status === 400) {
        throw AppError.badRequest(
          body?.message || "Invalid registration details.",
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      if (!response.ok || !body?.success || !body?.user?._id) {
        logger?.error(
          { status: response.status, upstreamMessage: body?.message },
          "Upstream BizFolio registration failed"
        );
        throw AppError.badGateway(
          "Could not complete registration on BizFolio right now. Please try again shortly.",
          ERROR_CODES.UPSTREAM_ERROR
        );
      }

      // Explicitly pick ONLY identity fields — never copy plan/billing/purchaseToken!
      const u = body.user;
      return {
        _id: u._id,
        name: u.name,
        workshopName: u.workshopName,
        phone: u.phone,
        role: u.role || "owner",
        location: {
          area: u.location?.area ?? area ?? null,
          city: u.location?.city ?? city ?? null,
        },
        ownerId: u.ownerId ?? null,
        isActive: u.isActive ?? true,
        createdAt: u.createdAt ?? new Date().toISOString(),
      };
    } catch (err) {
      if (err instanceof AppError) throw err;
      if (err.name === "AbortError") {
        throw AppError.gatewayTimeout(
          "BizFolio registration service timed out. Please retry in a moment.",
          ERROR_CODES.UPSTREAM_TIMEOUT
        );
      }
      logger?.error({ err }, "Network error contacting BizFolio registration API");
      throw AppError.badGateway(
        "Unable to reach BizFolio registration service right now.",
        ERROR_CODES.UPSTREAM_ERROR
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return { registerOwner };
}
