import { Router } from "express";
import { deployController } from "../controllers/deploy.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);
router.post("/:id/deploy", deployController.deploy);
router.get("/:id/deploy-status", deployController.status);
router.post("/:id/domain", deployController.setDomain);
router.post("/:id/verify-domain", deployController.verifyDomain);

export default router;
