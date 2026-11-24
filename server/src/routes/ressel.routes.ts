import { Router } from "express";
import { resselController } from "../controllers/ressel.controller.js";
import { requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  resselOrderSchema, resselOrderPatchSchema,
  resselProductSchema, resselProductPatchSchema,
  resselSupplierSchema, resselSupplierPatchSchema,
  resselShipmentSchema,
  resselReturnSchema, resselReturnPatchSchema,
  resselClientSchema,
} from "../validators/ressel.validator.js";

const router = Router();

router.use(requireAuth);

// Stats
router.get("/stats", resselController.getStats);

// Orders
router.get("/orders", resselController.listOrders);
router.get("/orders/:id", resselController.getOrder);
router.post("/orders", validate({ body: resselOrderSchema }), resselController.createOrder);
router.patch("/orders/:id", validate({ body: resselOrderPatchSchema }), resselController.updateOrder);
router.delete("/orders/:id", resselController.deleteOrder);

// Products
router.get("/products", resselController.listProducts);
router.get("/products/:id", resselController.getProduct);
router.post("/products", validate({ body: resselProductSchema }), resselController.createProduct);
router.patch("/products/:id", validate({ body: resselProductPatchSchema }), resselController.updateProduct);
router.delete("/products/:id", resselController.deleteProduct);

// Suppliers
router.get("/suppliers", resselController.listSuppliers);
router.post("/suppliers", validate({ body: resselSupplierSchema }), resselController.createSupplier);
router.patch("/suppliers/:id", validate({ body: resselSupplierPatchSchema }), resselController.updateSupplier);
router.delete("/suppliers/:id", resselController.deleteSupplier);

// Shipments
router.get("/shipments", resselController.listShipments);
router.post("/shipments", validate({ body: resselShipmentSchema }), resselController.createShipment);

// Returns
router.get("/returns", resselController.listReturns);
router.post("/returns", validate({ body: resselReturnSchema }), resselController.createReturn);
router.patch("/returns/:id", validate({ body: resselReturnPatchSchema }), resselController.updateReturn);

// Clients
router.get("/clients", resselController.listClients);
router.post("/clients", validate({ body: resselClientSchema }), resselController.createClient);

// Alerts
router.get("/alerts", resselController.listAlerts);
router.post("/alerts/:id/read", resselController.markAlertRead);
router.post("/alerts/read-all", resselController.markAllAlertsRead);
router.delete("/alerts/:id", resselController.dismissAlert);

// Platform Connections
router.get("/platform-connections", resselController.listPlatformConnections);

// Notification Rules
router.get("/notification-rules", resselController.listNotificationRules);

// Revenue
router.get("/revenue/monthly", resselController.getMonthlyRevenue);

// Tax Reports
router.get("/tax-reports", resselController.listTaxReports);

// Analytics
router.get("/pricing-suggestions", resselController.listPricingSuggestions);
router.get("/competitors", resselController.listCompetitors);
router.get("/stock-forecasts", resselController.listStockForecasts);
router.get("/margins", resselController.listMargins);

export default router;
