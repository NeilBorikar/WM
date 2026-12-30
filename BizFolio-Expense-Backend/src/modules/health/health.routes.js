import { Router } from "express";

export function createHealthRouter(controller) {
  const router = Router();
  router.get("/live", controller.live);
  router.get("/ready", controller.ready);
  return router;
}
