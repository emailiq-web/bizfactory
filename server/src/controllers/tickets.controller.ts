import type { Request, Response, NextFunction } from "express";
import { ticketsService } from "../services/tickets.service.js";

const actorOf = (req: Request) => ({ userId: req.userId, userRole: req.userRole });

export const ticketsController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const tickets = await ticketsService.list();
      res.json(tickets);
    } catch (err) { next(err); }
  },

  async listMy(req: Request, res: Response, next: NextFunction) {
    try {
      const tickets = await ticketsService.listMy(req.userId!);
      res.json(tickets);
    } catch (err) { next(err); }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await ticketsService.get(actorOf(req), req.params.id as string);
      res.json(ticket);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await ticketsService.create(req.userId!, req.body);
      res.status(201).json(ticket);
    } catch (err) { next(err); }
  },

  async reply(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await ticketsService.reply(actorOf(req), req.params.id as string, req.body.message);
      res.json(ticket);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const ticket = await ticketsService.update(actorOf(req), req.params.id as string, req.body);
      res.json(ticket);
    } catch (err) { next(err); }
  },
};
