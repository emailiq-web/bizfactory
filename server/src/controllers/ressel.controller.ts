import type { Request, Response, NextFunction } from "express";
import { resselService } from "../services/ressel/index.js";

function wrap(fn: (req: Request) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req).then((data) => res.json(data)).catch(next);
  };
}

export const resselController = {
  getStats: wrap((req) => resselService.getStats(req.userId!)),

  listOrders: wrap((req) => resselService.listOrders(req.userId!)),
  getOrder: wrap((req) => resselService.getOrder(req.params.id as string, req.userId!)),
  createOrder: wrap((req) => resselService.createOrder(req.userId!, req.body)),
  updateOrder: wrap((req) => resselService.updateOrder(req.params.id as string, req.userId!, req.body)),
  deleteOrder: wrap((req) => resselService.deleteOrder(req.params.id as string, req.userId!).then(() => ({}))),

  listProducts: wrap((req) => resselService.listProducts(req.userId!)),
  getProduct: wrap((req) => resselService.getProduct(req.params.id as string, req.userId!)),
  createProduct: wrap((req) => resselService.createProduct(req.userId!, req.body)),
  updateProduct: wrap((req) => resselService.updateProduct(req.params.id as string, req.userId!, req.body)),
  deleteProduct: wrap((req) => resselService.deleteProduct(req.params.id as string, req.userId!).then(() => ({}))),

  listSuppliers: wrap((req) => resselService.listSuppliers(req.userId!)),
  createSupplier: wrap((req) => resselService.createSupplier(req.userId!, req.body)),
  updateSupplier: wrap((req) => resselService.updateSupplier(req.params.id as string, req.userId!, req.body)),
  deleteSupplier: wrap((req) => resselService.deleteSupplier(req.params.id as string, req.userId!).then(() => ({}))),

  listShipments: wrap((req) => resselService.listShipments(req.userId!)),
  createShipment: wrap((req) => resselService.createShipment(req.userId!, req.body)),

  listReturns: wrap((req) => resselService.listReturns(req.userId!)),
  createReturn: wrap((req) => resselService.createReturn(req.userId!, req.body)),
  updateReturn: wrap((req) => resselService.updateReturn(req.params.id as string, req.userId!, req.body)),

  listClients: wrap((req) => resselService.listClients(req.userId!)),
  createClient: wrap((req) => resselService.createClient(req.userId!, req.body)),

  listAlerts: wrap((req) => resselService.listAlerts(req.userId!)),
  markAlertRead: wrap((req) => resselService.markAlertRead(req.params.id as string, req.userId!)),
  markAllAlertsRead: wrap((req) => resselService.markAllAlertsRead(req.userId!).then(() => ({}))),
  dismissAlert: wrap((req) => resselService.dismissAlert(req.params.id as string, req.userId!).then(() => ({}))),

  listPlatformConnections: wrap((req) => resselService.listPlatformConnections(req.userId!)),
  listNotificationRules: wrap((req) => resselService.listNotificationRules(req.userId!)),
  getMonthlyRevenue: wrap((req) => resselService.getMonthlyRevenue(req.userId!)),
  listTaxReports: wrap((req) => resselService.listTaxReports(req.userId!)),
  listPricingSuggestions: wrap((req) => resselService.listPricingSuggestions(req.userId!)),
  listCompetitors: wrap((req) => resselService.listCompetitors(req.userId!)),
  listStockForecasts: wrap((req) => resselService.listStockForecasts(req.userId!)),
  listMargins: wrap((req) => resselService.listMargins(req.userId!)),
};
