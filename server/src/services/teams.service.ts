import { supabaseAdmin } from "../config/database.js";
import { NotFoundError } from "../utils/errors.js";

export const teamsService = {
  async listMembers(userId: string) {
    const { data } = await supabaseAdmin
      .from("team_members")
      .select("*")
      .eq("user_id", userId)
      .order("joined_at", { ascending: false });
    return data || [];
  },

  async addMember(userId: string, memberData: { email: string; name: string; role: string }) {
    const { data, error } = await supabaseAdmin.from("team_members").insert({
      user_id: userId, ...memberData, joined_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    return data;
  },

  async removeMember(userId: string, memberId: string) {
    const { error } = await supabaseAdmin.from("team_members").delete().eq("id", memberId).eq("user_id", userId);
    if (error) throw new NotFoundError("Team member", memberId);
  },

  async listInvites(userId: string) {
    const { data } = await supabaseAdmin
      .from("team_invites")
      .select("*")
      .eq("user_id", userId)
      .order("invited_at", { ascending: false });
    return data || [];
  },

  async createInvite(userId: string, email: string) {
    const { data, error } = await supabaseAdmin.from("team_invites").insert({
      user_id: userId, email, invited_by: userId, status: "pending",
      invited_at: new Date().toISOString(),
    }).select().single();
    if (error) throw error;
    return data;
  },
};
