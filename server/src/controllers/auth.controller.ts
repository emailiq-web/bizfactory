import type { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";

export const authController = {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.login(req.body.email, req.body.password, req.body.captchaToken);
      res.json(result);
    } catch (err) { next(err); }
  },

  async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await authService.register(req.body.email, req.body.name, req.body.password, req.body.captchaToken);
      res.status(201).json(result);
    } catch (err) { next(err); }
  },

  async me(req: Request, res: Response, next: NextFunction) {
    try {
      const profile = await authService.getProfile(req.userId!);
      res.json(profile);
    } catch (err) { next(err); }
  },

  async session(req: Request, res: Response, next: NextFunction) {
    try {
      const header = req.headers.authorization;
      const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
      const profile = token ? await authService.getSession(token) : null;
      res.json(profile);
    } catch (err) { next(err); }
  },
};
