import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { loginBizFolioSchema, registerViaBizFolioSchema } from "./auth.validator.js";

export function createAuthRouter({ controller, authenticate, authLimiter }) {
  const router = Router();

  router.post(
    "/login-bizfolio",
    authLimiter,
    validate(loginBizFolioSchema),
    controller.loginBizFolio
  );

  router.post(
    "/register",
    authLimiter,
    validate(registerViaBizFolioSchema),
    controller.register
  );

  router.get("/me", authenticate, controller.me);
  router.get("/team", authenticate, controller.team);

  return router;
}
