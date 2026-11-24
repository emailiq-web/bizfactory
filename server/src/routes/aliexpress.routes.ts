import { Router } from "express";
import { aliexpressController } from "../controllers/aliexpress.controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// L'import crée des produits dans le compte de l'appelant : l'identité ne peut
// pas être déduite du "premier profil venu" (ancien resolveUserId).
router.use(requireAuth);
router.post("/import", aliexpressController.importProduct);

export default router;
