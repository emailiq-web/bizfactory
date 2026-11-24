import { Router } from "express";
import { ticketsController } from "../controllers/tickets.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { createTicketSchema, replyTicketSchema, updateTicketSchema } from "../validators/tickets.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/", ticketsController.listMy);
router.get("/admin", requireAdmin, ticketsController.list);
router.get("/:id", ticketsController.get);
router.post("/", validate({ body: createTicketSchema }), ticketsController.create);
router.post("/:id/reply", validate({ body: replyTicketSchema }), ticketsController.reply);
router.patch("/:id", validate({ body: updateTicketSchema }), ticketsController.update);

export default router;
