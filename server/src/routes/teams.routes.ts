import { Router } from "express";
import { teamsController } from "../controllers/teams.controller.js";
import { validate } from "../middleware/validate.js";
import { requireAuth } from "../middleware/auth.js";
import { addTeamMemberSchema } from "../validators/teams.validator.js";

const router = Router();

router.use(requireAuth);
router.get("/members", teamsController.listMembers);
router.post("/members", validate({ body: addTeamMemberSchema }), teamsController.addMember);
router.delete("/members/:id", teamsController.removeMember);
router.get("/invites", teamsController.listInvites);
router.post("/invites", teamsController.createInvite);

export default router;
