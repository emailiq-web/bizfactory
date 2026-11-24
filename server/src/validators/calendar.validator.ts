import { z } from "zod";

export const createEventSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  date: z.string(),
  start_time: z.string(),
  end_time: z.string(),
  color: z.string().optional(),
  type: z.enum(["event", "call"]).optional().default("event"),
  call_id: z.string().optional(),
});

export const updateEventSchema = createEventSchema.partial();

export const createCallSchema = z.object({
  with_name: z.string().min(1).max(200),
  with_email: z.string().email().optional(),
  with_role: z.enum(["team", "client", "support"]),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  date: z.string(),
  start_time: z.string(),
  end_time: z.string(),
  meeting_link: z.string().url().optional().default(""),
});
