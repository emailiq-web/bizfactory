import { Router } from "express";
import { paymentsController } from "../controllers/payments.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { webhookLimiter } from "../middleware/rateLimiter.js";
import { createCheckoutSchema, createPaymentIntentSchema } from "../validators/payments.validator.js";

const router = Router();

router.post("/create-checkout-session", requireAuth, validate({ body: createCheckoutSchema }), paymentsController.createCheckoutSession);
router.post("/create-payment-intent", requireAuth, validate({ body: createPaymentIntentSchema }), paymentsController.createPaymentIntent);
router.post("/webhook", webhookLimiter, paymentsController.handleWebhook);

export default router;
