import type { Request, Response, NextFunction } from "express";
import { ordersService } from "../services/orders.service.js";

const actorOf = (req: Request) => ({ userId: req.userId, userRole: req.userRole });

export const ordersController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const orders = await ordersService.list(actorOf(req), req.query.store_id as string);
      res.json(orders);
    } catch (err) { next(err); }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const order = await ordersService.get(actorOf(req), req.params.id as string);
      res.json(order);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const order = await ordersService.create(actorOf(req), req.body);
      res.status(201).json(order);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const order = await ordersService.update(actorOf(req), req.params.id as string, req.body);
      res.json(order);
    } catch (err) { next(err); }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await ordersService.delete(actorOf(req), req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
