import { Router } from "express";
import { packsController } from "../controllers/packs.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { createPackSchema, updatePackSchema } from "../validators/packs.validator.js";

const router = Router();

router.get("/", packsController.list);
router.get("/:id", packsController.get);
router.post("/", requireAuth, requireAdmin, validate({ body: createPackSchema }), packsController.create);
router.patch("/:id", requireAuth, requireAdmin, validate({ body: updatePackSchema }), packsController.update);
router.delete("/:id", requireAuth, requireAdmin, packsController.delete);

export default router;
