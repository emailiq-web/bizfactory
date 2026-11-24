import { api } from "../api/client";
import { generateId } from "../utils";
import { sb } from "./helpers";
import { mockEvents, mockCalls } from "./mock-data";
import type { CalendarEvent, CallBooking } from "../types";

export const calendar = {
  async list(): Promise<CalendarEvent[]> {
    if (sb()) {
      return api.get<CalendarEvent[]>("/calendar/events");
    }
    return mockEvents;
  },

  async create(eventData: Partial<CalendarEvent>): Promise<CalendarEvent> {
    if (sb()) {
      return api.post<CalendarEvent>("/calendar/events", eventData);
    }
    const event: CalendarEvent = {
      id: `evt_${generateId()}`,
      user_id: "",
      title: eventData.title || "",
      date: eventData.date || "",
      start_time: eventData.start_time || "",
      end_time: eventData.end_time || "",
      type: (eventData.type as "event" | "call") || "event",
      created_at: new Date().toISOString(),
    };
    mockEvents.push(event);
    return event;
  },

  async update(id: string, updateData: Partial<CalendarEvent>): Promise<CalendarEvent> {
    if (sb()) {
      return api.patch<CalendarEvent>(`/calendar/events/${id}`, updateData);
    }
    const idx = mockEvents.findIndex((e) => e.id === id);
    if (idx === -1) return Promise.reject("Event not found");
    mockEvents[idx] = { ...mockEvents[idx], ...updateData };
    return mockEvents[idx];
  },

  async delete(id: string): Promise<void> {
    if (sb()) {
      await api.delete(`/calendar/events/${id}`);
      return;
    }
    const idx = mockEvents.findIndex((e) => e.id === id);
    if (idx > -1) mockEvents.splice(idx, 1);
  },
};

export const calls = {
  async list(): Promise<CallBooking[]> {
    if (sb()) {
      return api.get<CallBooking[]>("/calendar/calls");
    }
    return mockCalls;
  },

  async create(callData: Partial<CallBooking>): Promise<CallBooking> {
    if (sb()) {
      return api.post<CallBooking>("/calendar/calls", callData);
    }
    const call: CallBooking = {
      id: `call_${generateId()}`,
      user_id: "",
      with_name: callData.with_name || "",
      with_role: (callData.with_role as "team" | "client" | "support") || "support",
      title: callData.title || "",
      date: callData.date || "",
      start_time: callData.start_time || "",
      end_time: callData.end_time || "",
      meeting_link: callData.meeting_link || "",
      status: "scheduled",
      created_at: new Date().toISOString(),
    };
    mockCalls.push(call);
    return call;
  },
};
