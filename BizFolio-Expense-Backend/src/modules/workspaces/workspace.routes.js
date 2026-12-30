import { Router } from "express";
import { ROLES } from "../../config/constants.js";
import { requireRoles } from "../../middleware/authorize.js";
import { validate } from "../../middleware/validate.js";
import { updateWorkspaceSettingsSchema } from "./workspace.validator.js";

export function createWorkspaceRouter({ controller, authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get("/", controller.getWorkspace);
  router.patch(
    "/settings",
    requireRoles(ROLES.OWNER),
    validate(updateWorkspaceSettingsSchema),
    controller.updateSettings
  );

  return router;
}
