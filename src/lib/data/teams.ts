import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockTeamMembers, mockTeamInvites } from "./mock-data";
import type { TeamMember, TeamInvite } from "../types";

export const teams = {
  async listMembers(): Promise<TeamMember[]> {
    if (sb()) {
      return api.get<TeamMember[]>("/teams/members");
    }
    return mockTeamMembers;
  },

  async addMember(data: { email: string; name: string; role: string }): Promise<TeamMember> {
    if (sb()) {
      return api.post<TeamMember>("/teams/members", data);
    }
    const member: TeamMember = {
      id: `tm_${generateId()}`,
      email: data.email,
      name: data.name,
      role: data.role as "admin" | "member",
      joined_at: new Date().toISOString(),
    };
    mockTeamMembers.push(member);
    return member;
  },

  async removeMember(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/teams/members/${id}`);
      return;
    }
    const idx = mockTeamMembers.findIndex((m) => m.id === id);
    if (idx > -1) mockTeamMembers.splice(idx, 1);
  },

  async listInvites(): Promise<TeamInvite[]> {
    if (sb()) {
      return api.get<TeamInvite[]>("/teams/invites");
    }
    return mockTeamInvites;
  },

  async createInvite(email: string): Promise<TeamInvite> {
    if (sb()) {
      return api.post<TeamInvite>("/teams/invites", { email });
    }
    const invite: TeamInvite = {
      id: `ti_${generateId()}`,
      email,
      invited_by: "current_user",
      invited_at: new Date().toISOString(),
      status: "pending",
    };
    mockTeamInvites.push(invite);
    return invite;
  },
};
