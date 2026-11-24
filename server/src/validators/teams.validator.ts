import { z } from "zod";

export const addTeamMemberSchema = z.object({
  email: z.string().email(),
  name: z.string().min(2).max(100),
  role: z.enum(["admin", "member"]).optional().default("member"),
});

export const updateTeamMemberSchema = z.object({
  role: z.enum(["admin", "member"]),
});
