import { Router } from "express";
import { calendarController } from "../controllers/calendar.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { createEventSchema, updateEventSchema, createCallSchema } from "../validators/calendar.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/events", calendarController.listEvents);
router.post("/events", validate({ body: createEventSchema }), calendarController.createEvent);
router.patch("/events/:id", validate({ body: updateEventSchema }), calendarController.updateEvent);
router.delete("/events/:id", calendarController.deleteEvent);
router.get("/calls", calendarController.listCalls);
router.post("/calls", validate({ body: createCallSchema }), calendarController.createCall);

export default router;
