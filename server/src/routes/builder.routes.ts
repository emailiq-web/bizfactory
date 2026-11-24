import { Router } from "express";
import { builderController } from "../controllers/builder.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { generateStoreSchema, generateImageSchema, deployStoreSchema } from "../validators/builder.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/providers", builderController.getProviders);
router.post("/generate-store", validate({ body: generateStoreSchema }), builderController.generateStore);
router.post("/generate-code", builderController.generateCode);
router.post("/generate-image", validate({ body: generateImageSchema }), builderController.generateImage);
router.post("/chat", builderController.chat);
router.post("/deploy", validate({ body: deployStoreSchema }), builderController.deploy);

export default router;
