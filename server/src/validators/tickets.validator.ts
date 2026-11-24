import { z } from "zod";

export const createTicketSchema = z.object({
  subject: z.string().min(2).max(200),
  message: z.string().min(1).max(5000),
  priority: z.enum(["low", "medium", "high"]).optional().default("medium"),
});

export const replyTicketSchema = z.object({
  message: z.string().min(1).max(5000),
});

export const updateTicketSchema = z.object({
  status: z.enum(["open", "in_progress", "closed"]).optional(),
  priority: z.enum(["low", "medium", "high"]).optional(),
});
