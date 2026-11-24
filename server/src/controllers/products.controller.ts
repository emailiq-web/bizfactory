import type { Request, Response, NextFunction } from "express";
import { productsService } from "../services/products.service.js";

const actorOf = (req: Request) => ({ userId: req.userId, userRole: req.userRole });

export const productsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const products = await productsService.list(actorOf(req), req.query.store_id as string);
      res.json(products);
    } catch (err) { next(err); }
  },

  async get(req: Request, res: Response, next: NextFunction) {
    try {
      const product = await productsService.get(actorOf(req), req.params.id as string);
      res.json(product);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const product = await productsService.create(actorOf(req), req.body);
      res.status(201).json(product);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const product = await productsService.update(actorOf(req), req.params.id as string, req.body);
      res.json(product);
    } catch (err) { next(err); }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await productsService.delete(actorOf(req), req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
