import { Router } from "express";
import { analyticsService } from "../services/analytics.service.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);
router.get("/dashboard", async (req, res, next) => {
  try {
    const stats = await analyticsService.getDashboardStats(req.userId!);
    res.json(stats);
  } catch (err) { next(err); }
});

export default router;
