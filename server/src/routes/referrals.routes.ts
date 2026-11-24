import { Router } from "express";
import { referralsController } from "../controllers/referrals.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);
router.get("/", referralsController.list);

export default router;
