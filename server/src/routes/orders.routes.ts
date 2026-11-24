import { Router } from "express";
import { ordersController } from "../controllers/orders.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { createOrderSchema, updateOrderSchema } from "../validators/orders.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/", ordersController.list);
router.get("/:id", ordersController.get);
router.post("/", validate({ body: createOrderSchema }), ordersController.create);
router.patch("/:id", validate({ body: updateOrderSchema }), ordersController.update);
router.delete("/:id", ordersController.delete);

export default router;
