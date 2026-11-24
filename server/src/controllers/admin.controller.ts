import type { Request, Response, NextFunction } from "express";
import { adminService } from "../services/admin.service.js";
import { analyticsService } from "../services/analytics.service.js";

export const adminController = {
  async getStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const stats = await analyticsService.getAdminStats();
      res.json(stats);
    } catch (err) { next(err); }
  },

  async listUsers(_req: Request, res: Response, next: NextFunction) {
    try {
      const users = await adminService.listUsers();
      res.json(users);
    } catch (err) { next(err); }
  },

  async getUser(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await adminService.getUser(req.params.id as string);
      res.json(user);
    } catch (err) { next(err); }
  },

  async updateUser(req: Request, res: Response, next: NextFunction) {
    try {
      const user = await adminService.updateUser(req.params.id as string, req.body);
      res.json(user);
    } catch (err) { next(err); }
  },

  async updateUserPassword(req: Request, res: Response) {
    try {
      const { password } = req.body;
      if (!password || password.length < 6) {
        return res.status(400).json({ error: "Le mot de passe doit contenir au moins 6 caractères" });
      }
      const result = await adminService.updateUserPassword(req.params.id as string, password);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  },

  async getSettings(_req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await adminService.getSiteSettings();
      res.json(settings);
    } catch (err) { next(err); }
  },

  async updateSettings(req: Request, res: Response, next: NextFunction) {
    try {
      const settings = await adminService.updateSiteSettings(req.body);
      res.json(settings);
    } catch (err) { next(err); }
  },

  async getLogs(_req: Request, res: Response, next: NextFunction) {
    try {
      const logs = await adminService.getActivityLogs();
      res.json(logs);
    } catch (err) { next(err); }
  },

  async listDeployedStores(_req: Request, res: Response, next: NextFunction) {
    try {
      const stores = await adminService.listDeployedStores();
      res.json(stores);
    } catch (err) { next(err); }
  },

  async listStoresWithStats(_req: Request, res: Response, next: NextFunction) {
    try {
      const stores = await adminService.listStoresWithStats();
      res.json(stores);
    } catch (err) { next(err); }
  },
};
