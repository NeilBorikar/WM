import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";

export function createAuthController({ authService }) {
  return {
    loginBizFolio: asyncHandler(async (req, res) => {
      const result = await authService.loginWithBizFolio(req.validated.body);
      return sendSuccess(res, result, {
        message: "Logged in successfully via BizFolio.",
      });
    }),

    register: asyncHandler(async (req, res) => {
      const result = await authService.registerViaBizFolio(req.validated.body);
      return sendSuccess(res, result, {
        statusCode: 201,
        message: "Account registered on BizFolio and Expense workspace initialized.",
      });
    }),

    me: asyncHandler(async (req, res) => {
      return sendSuccess(res, {
        user: req.user,
        ownerId: req.ownerId,
        workspace: req.workspace,
      });
    }),

    team: asyncHandler(async (req, res) => {
      const team = await authService.getTeamMembers(req.ownerId);
      return sendSuccess(res, team);
    }),
  };
}
