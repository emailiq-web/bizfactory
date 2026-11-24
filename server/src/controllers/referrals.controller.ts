import type { Request, Response, NextFunction } from "express";
import { referralsService } from "../services/referrals.service.js";

export const referralsController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const refs = await referralsService.list(req.userId!);
      res.json(refs);
    } catch (err) { next(err); }
  },
};
