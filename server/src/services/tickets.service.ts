import { supabaseAdmin } from "../config/database.js";
import type { ActorContext } from "../middleware/ownership.js";
import { assertTicketOwnership } from "../middleware/ownership.js";
import { NotFoundError } from "../utils/errors.js";

export const ticketsService = {
  /** Usage ADMIN uniquement : la route est protégée par requireAdmin. */
  async list() {
    const { data } = await supabaseAdmin.from("tickets").select("*").order("created_at", { ascending: false });
    return data || [];
  },

  async listMy(userId: string) {
    const { data } = await supabaseAdmin
      .from("tickets")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    return data || [];
  },

  async get(actor: ActorContext, id: string) {
    await assertTicketOwnership(actor, id);
    const { data, error } = await supabaseAdmin.from("tickets").select("*, ticket_replies(*)").eq("id", id).single();
    if (error || !data) throw new NotFoundError("Ticket", id);
    return data;
  },

  async create(userId: string, ticketData: { subject: string; message: string; priority: string }) {
    const { data, error } = await supabaseAdmin.from("tickets").insert({
      ...ticketData,
      user_id: userId,
      status: "open",
    }).select().single();
    if (error) throw error;
    return data;
  },

  async reply(actor: ActorContext, ticketId: string, message: string) {
    await assertTicketOwnership(actor, ticketId);
    const { error: replyError } = await supabaseAdmin.from("ticket_replies").insert({
      ticket_id: ticketId, user_id: actor.userId!, message, author: "customer",
    });
    if (replyError) throw replyError;
    const { data } = await supabaseAdmin.from("tickets").select("*, ticket_replies(*)").eq("id", ticketId).single();
    return data;
  },

  async update(actor: ActorContext, id: string, updateData: any) {
    await assertTicketOwnership(actor, id);
    const safeUpdate = { ...(updateData || {}) };
    delete safeUpdate.user_id;
    const { data, error } = await supabaseAdmin
      .from("tickets")
      .update(safeUpdate)
      .eq("id", id)
      .select()
      .single();
    if (error) throw new NotFoundError("Ticket", id);
    return data;
  },
};
