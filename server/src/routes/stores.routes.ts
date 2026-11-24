import { Router } from "express";
import { storesController } from "../controllers/stores.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { createStoreSchema, updateStoreSchema } from "../validators/stores.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/", storesController.list);
router.get("/by-subdomain/:subdomain", storesController.getBySubdomain);
router.get("/:id", storesController.get);
router.post("/", validate({ body: createStoreSchema }), storesController.create);
router.patch("/:id", validate({ body: updateStoreSchema }), storesController.update);
router.delete("/:id", storesController.delete);

export default router;
