import type { Request, Response, NextFunction } from "express";
import { packsService } from "../services/packs.service.js";

export const packsController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const packs = await packsService.list();
      res.json(packs);
    } catch (err) { next(err); }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const pack = await packsService.get(req.params.id as string);
      res.json(pack);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const pack = await packsService.create(req.body);
      res.status(201).json(pack);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const pack = await packsService.update(req.params.id as string, req.body);
      res.json(pack);
    } catch (err) { next(err); }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await packsService.delete(req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
