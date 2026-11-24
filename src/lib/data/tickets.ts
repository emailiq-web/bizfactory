import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockTickets } from "./mock-data";
import type { Ticket, TicketReply } from "../types";

export const tickets = {
  async list(): Promise<Ticket[]> {
    if (sb()) {
      return api.get<Ticket[]>("/tickets/admin");
    }
    return mockTickets;
  },

  async listMy(): Promise<Ticket[]> {
    if (sb()) {
      return api.get<Ticket[]>("/tickets");
    }
    return mockTickets;
  },

  async get(id: string): Promise<Ticket> {
    if (sb()) {
      return api.get<Ticket>(`/tickets/${id}`);
    }
    const ticket = mockTickets.find((t) => t.id === id);
    if (!ticket) return Promise.reject("Not found");
    return ticket;
  },

  async create(data: { subject: string; message: string; priority: string }): Promise<Ticket> {
    if (sb()) {
      return api.post<Ticket>("/tickets", data);
    }
    const ticket: Ticket = {
      id: `tkt_${generateId()}`,
      subject: data.subject,
      message: data.message,
      customer_name: "",
      customer_email: "",
      status: "open",
      priority: data.priority as "low" | "medium" | "high",
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      replies: [],
    };
    mockTickets.push(ticket);
    return ticket;
  },

  async reply(ticketId: string, message: string): Promise<Ticket> {
    if (sb()) {
      return api.post<Ticket>(`/tickets/${ticketId}/reply`, { message });
    }
    const ticket = mockTickets.find((t) => t.id === ticketId);
    if (!ticket) return Promise.reject("Ticket not found");
    const reply: TicketReply = {
      id: `reply_${generateId()}`,
      author: "customer",
      message,
      created_at: new Date().toISOString(),
    };
    ticket.replies.push(reply);
    return ticket;
  },
};
