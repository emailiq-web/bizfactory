import { Router } from "express";
import { couponsController } from "../controllers/coupons.controller.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";

const router = Router();

router.get("/validate/:code", couponsController.validate);
router.use(requireAuth, requireAdmin);
router.get("/", couponsController.list);
router.post("/", couponsController.create);
router.patch("/:id", couponsController.update);
router.delete("/:id", couponsController.delete);

export default router;
