import { z } from "zod";

const orderItemSchema = z.object({
  product_id: z.string(),
  product_name: z.string(),
  quantity: z.number().int().positive(),
  unit_price: z.number().positive(),
  total: z.number().positive(),
});

export const createOrderSchema = z.object({
  store_id: z.string().uuid(),
  customer_name: z.string().min(1).max(200),
  customer_email: z.string().email(),
  customer_address: z.string().min(1).max(500),
  items: z.array(orderItemSchema).min(1),
  subtotal: z.number().positive(),
  shipping: z.number().min(0),
  total: z.number().positive(),
  notes: z.string().max(1000).optional(),
  // payment_status n'est pas accepté du client : le serveur force "pending".
});

export const updateOrderSchema = z.object({
  status: z.enum(["pending", "confirmed", "shipped", "delivered", "cancelled", "refunded"]).optional(),
  // payment_status est géré côté serveur uniquement (jamais modifiable ici).
  notes: z.string().max(1000).optional(),
  tracking_number: z.string().max(200).optional(),
});
