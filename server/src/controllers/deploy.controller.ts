import type { Request, Response, NextFunction } from "express";
import { deployService } from "../services/deploy.service.js";

const actorOf = (req: Request) => ({ userId: req.userId, userRole: req.userRole });

export const deployController = {
  async deploy(req: Request, res: Response, next: NextFunction) {
    try {
      const { url } = await deployService.deploy(actorOf(req), req.params.id as string);
      res.json({ url, status: "deployed" });
    } catch (err) { next(err); }
  },

  async status(req: Request, res: Response, next: NextFunction) {
    try {
      const status = await deployService.getDeployStatus(actorOf(req), req.params.id as string);
      res.json(status);
    } catch (err) { next(err); }
  },

  async setDomain(req: Request, res: Response, next: NextFunction) {
    try {
      await deployService.setCustomDomain(actorOf(req), req.params.id as string, req.body.domain as string);
      res.json({ success: true });
    } catch (err) { next(err); }
  },

  async verifyDomain(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await deployService.verifyCustomDomain(actorOf(req), req.params.id as string);
      res.json(result);
    } catch (err) { next(err); }
  },
};
