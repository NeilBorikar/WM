import { getDatabaseHealth } from "../../config/database.js";
import { sendSuccess } from "../../utils/response.js";

export function createHealthController({ getConnections, env }) {
  return {
    live(_req, res) {
      return sendSuccess(res, {
        status: "ok",
        service: "bizfolio-expense-backend",
        env: env.NODE_ENV,
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    },

    ready(_req, res) {
      const dbHealth = getDatabaseHealth(getConnections());
      const statusCode = dbHealth.ready ? 200 : 503;
      return res.status(statusCode).json({
        success: dbHealth.ready,
        data: {
          status: dbHealth.ready ? "ready" : "degraded",
          databases: {
            expenseDb: dbHealth.expenseDb,
            bizfolioDb: dbHealth.bizfolioDb,
          },
          timestamp: new Date().toISOString(),
        },
      });
    },
  };
}
