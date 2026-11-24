import type { Request, Response, NextFunction } from "express";
import { storesService } from "../services/stores.service.js";

const actorOf = (req: Request) => ({ userId: req.userId, userRole: req.userRole });

export const storesController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const stores = await storesService.list(actorOf(req));
      res.json(stores);
    } catch (err) { next(err); }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const store = await storesService.get(actorOf(req), req.params.id as string);
      res.json(store);
    } catch (err) { next(err); }
  },

  async getBySubdomain(req: Request, res: Response, next: NextFunction) {
    try {
      const store = await storesService.getBySubdomain(actorOf(req), req.params.subdomain as string);
      if (!store) return res.status(404).json({ error: { code: "NOT_FOUND", message: "Store introuvable" } });
      res.json(store);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const store = await storesService.create(req.userId!, req.body);
      res.status(201).json(store);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const store = await storesService.update(actorOf(req), req.params.id as string, req.body);
      res.json(store);
    } catch (err) { next(err); }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await storesService.delete(actorOf(req), req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
