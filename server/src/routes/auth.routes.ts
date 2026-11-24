import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimiter.js";
import { loginSchema, registerSchema } from "../validators/auth.validator.js";

const router = Router();

router.post("/login", authLimiter, validate({ body: loginSchema }), authController.login);
router.post("/register", authLimiter, validate({ body: registerSchema }), authController.register);
router.get("/me", requireAuth, authController.me);
router.get("/session", authController.session);

export default router;
