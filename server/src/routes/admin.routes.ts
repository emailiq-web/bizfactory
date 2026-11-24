import { Router } from "express";
import { adminController } from "../controllers/admin.controller.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { requireRecent2fa } from "../middleware/requireRecent2fa.js";

const router = Router();

// Toute opération admin exige une preuve 2FA récente lue côté serveur,
// jamais un simple booléen fourni par le navigateur.
router.use(requireAuth, requireAdmin, requireRecent2fa);
router.get("/stats", adminController.getStats);
router.get("/users", adminController.listUsers);
router.get("/users/:id", adminController.getUser);
router.patch("/users/:id", adminController.updateUser);
router.post("/users/:id/password", adminController.updateUserPassword);
router.get("/settings", adminController.getSettings);
router.put("/settings", adminController.updateSettings);
router.get("/logs", adminController.getLogs);
router.get("/stores/deployed", adminController.listDeployedStores);
router.get("/stores", adminController.listStoresWithStats);

export default router;
