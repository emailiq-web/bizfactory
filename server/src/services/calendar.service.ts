import { supabaseAdmin } from "../config/database.js";
import { NotFoundError } from "../utils/errors.js";

export const calendarService = {
  async listEvents(userId: string) {
    const { data } = await supabaseAdmin
      .from("calendar_events")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: true });
    return data || [];
  },

  async createEvent(userId: string, eventData: any) {
    const { data, error } = await supabaseAdmin.from("calendar_events").insert({
      user_id: userId, ...eventData,
    }).select().single();
    if (error) throw error;
    return data;
  },

  async updateEvent(id: string, userId: string, updateData: any) {
    const { data, error } = await supabaseAdmin
      .from("calendar_events")
      .update(updateData)
      .eq("id", id)
      .eq("user_id", userId)
      .select().single();
    if (error) throw new NotFoundError("Event", id);
    return data;
  },

  async deleteEvent(id: string, userId: string) {
    const { error } = await supabaseAdmin.from("calendar_events").delete().eq("id", id).eq("user_id", userId);
    if (error) throw new NotFoundError("Event", id);
  },

  async listCalls(userId: string) {
    const { data } = await supabaseAdmin
      .from("call_bookings")
      .select("*")
      .eq("user_id", userId)
      .order("date", { ascending: true });
    return data || [];
  },

  async createCall(userId: string, callData: any) {
    const { data, error } = await supabaseAdmin.from("call_bookings").insert({
      user_id: userId, ...callData,
    }).select().single();
    if (error) throw error;
    return data;
  },
};
