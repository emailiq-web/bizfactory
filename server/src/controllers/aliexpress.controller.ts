import type { Request, Response, NextFunction } from "express";
import { aliexpressService } from "../services/aliexpress.service.js";
import { UnauthorizedError } from "../utils/errors.js";

export const aliexpressController = {
  async importProduct(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.userId) throw new UnauthorizedError("Authentification requise");
      const product = await aliexpressService.importProduct(req.userId, req.body);
      res.status(201).json(product);
    } catch (err) { next(err); }
  },
};
