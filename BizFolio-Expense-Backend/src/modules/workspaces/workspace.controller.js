import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";

export function createWorkspaceController({ workspaceService }) {
  return {
    getWorkspace: asyncHandler(async (req, res) => {
      const workspace = await workspaceService.getWorkspaceByOwner(req.ownerId);
      return sendSuccess(res, workspace);
    }),

    updateSettings: asyncHandler(async (req, res) => {
      const workspace = await workspaceService.updateSettings(
        req.ownerId,
        req.validated.body
      );
      return sendSuccess(res, workspace, {
        message: "Workspace settings updated successfully.",
      });
    }),
  };
}
