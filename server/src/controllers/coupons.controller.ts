import type { Request, Response, NextFunction } from "express";
import { couponsService } from "../services/coupons.service.js";

export const couponsController = {
  async list(_req: Request, res: Response, next: NextFunction) {
    try {
      const coupons = await couponsService.list();
      res.json(coupons);
    } catch (err) { next(err); }
  },

  async validate(req: Request, res: Response, next: NextFunction) {
    try {
      const coupon = await couponsService.getByCode(req.params.code as string);
      res.json(coupon);
    } catch (err) { next(err); }
  },

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const coupon = await couponsService.create(req.body);
      res.status(201).json(coupon);
    } catch (err) { next(err); }
  },

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const coupon = await couponsService.update(req.params.id as string, req.body);
      res.json(coupon);
    } catch (err) { next(err); }
  },

  async delete(req: Request, res: Response, next: NextFunction) {
    try {
      await couponsService.delete(req.params.id as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
