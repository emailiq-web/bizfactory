import type { Request, Response, NextFunction } from "express";
import { calendarService } from "../services/calendar.service.js";

export const calendarController = {
  async listEvents(req: Request, res: Response, next: NextFunction) {
    try {
      const events = await calendarService.listEvents(req.userId!);
      res.json(events);
    } catch (err) { next(err); }
  },

  async createEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await calendarService.createEvent(req.userId!, req.body);
      res.status(201).json(event);
    } catch (err) { next(err); }
  },

  async updateEvent(req: Request, res: Response, next: NextFunction) {
    try {
      const event = await calendarService.updateEvent(req.params.id as string, req.userId!, req.body);
      res.json(event);
    } catch (err) { next(err); }
  },

  async deleteEvent(req: Request, res: Response, next: NextFunction) {
    try {
      await calendarService.deleteEvent(req.params.id as string, req.userId!);
      res.status(204).end();
    } catch (err) { next(err); }
  },

  async listCalls(req: Request, res: Response, next: NextFunction) {
    try {
      const calls = await calendarService.listCalls(req.userId!);
      res.json(calls);
    } catch (err) { next(err); }
  },

  async createCall(req: Request, res: Response, next: NextFunction) {
    try {
      const call = await calendarService.createCall(req.userId!, req.body);
      res.status(201).json(call);
    } catch (err) { next(err); }
  },
};
