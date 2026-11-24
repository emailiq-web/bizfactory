import { Router } from "express";
import { purchasesController } from "../controllers/purchases.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { buyPackSchema } from "../validators/payments.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/", purchasesController.list);
router.get("/my-packs", purchasesController.getMyPacks);
router.post("/buy-pack", validate({ body: buyPackSchema }), purchasesController.buyPack);
router.post("/activate-license", purchasesController.activateLicense);
router.get("/favorites", purchasesController.getFavorites);
router.post("/favorites", purchasesController.addFavorite);
router.delete("/favorites/:packId", purchasesController.removeFavorite);
router.get("/licenses", requireAdmin, purchasesController.listLicenseKeys);

export default router;
