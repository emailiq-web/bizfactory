import type { Request, Response, NextFunction } from "express";
import { purchasesService } from "../services/purchases.service.js";
import { emailService } from "../services/email.service.js";

export const purchasesController = {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const purchases = await purchasesService.list(req.userId);
      res.json(purchases);
    } catch (err) { next(err); }
  },

  async getMyPacks(req: Request, res: Response, next: NextFunction) {
    try {
      const packs = await purchasesService.getMyPacks(req.userId!);
      res.json(packs);
    } catch (err) { next(err); }
  },

  async buyPack(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await purchasesService.buyPack(req.userId!, req.body.packId, req.body.paymentIntentId);
      if (req.userEmail && req.userId) {
        emailService.send("license_activated", {
          email: req.userEmail,
          userId: req.userId,
          emailConfirmed: Boolean(req.userEmailConfirmedAt),
          reference: result.license_key,
          productLabel: req.body.packId,
        }).catch(() => {});
      }
      res.status(201).json(result);
    } catch (err) { next(err); }
  },

  async activateLicense(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await purchasesService.activateLicenseKey(req.userId!, req.body.key, req.accessToken!);
      res.json(result);
    } catch (err) { next(err); }
  },

  async listLicenseKeys(_req: Request, res: Response, next: NextFunction) {
    try {
      const keys = await purchasesService.listLicenseKeys();
      res.json(keys);
    } catch (err) { next(err); }
  },

  async getFavorites(req: Request, res: Response, next: NextFunction) {
    try {
      const favs = await purchasesService.getFavorites(req.userId!);
      res.json(favs);
    } catch (err) { next(err); }
  },

  async addFavorite(req: Request, res: Response, next: NextFunction) {
    try {
      const fav = await purchasesService.addFavorite(req.userId!, req.body.pack_id, req.body);
      res.status(201).json(fav);
    } catch (err) { next(err); }
  },

  async removeFavorite(req: Request, res: Response, next: NextFunction) {
    try {
      await purchasesService.removeFavorite(req.userId!, req.params.packId as string);
      res.status(204).end();
    } catch (err) { next(err); }
  },
};
