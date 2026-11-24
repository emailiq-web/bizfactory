import { Router } from "express";
import { productsController } from "../controllers/products.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { createProductSchema, updateProductSchema } from "../validators/products.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/", productsController.list);
router.get("/:id", productsController.get);
router.post("/", validate({ body: createProductSchema }), productsController.create);
router.patch("/:id", validate({ body: updateProductSchema }), productsController.update);
router.delete("/:id", productsController.delete);

export default router;
