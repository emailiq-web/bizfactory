import type { Request, Response, NextFunction } from "express";
import { stripeService, planForPriceId } from "../services/payments/stripe.service.js";
import { planForAmountEur, packForAmountEur } from "../services/payments/catalog.js";
import { supabaseAdmin } from "../config/database.js";
import { logger } from "../utils/logger.js";
import { PaymentError } from "../utils/errors.js";

const SUBSCRIBABLE_PLANS = new Set(["starter", "pro", "enterprise"]);

export const paymentsController = {
  async createCheckoutSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", req.userId!)
        .single();
      const { data: sub } = await supabaseAdmin
        .from("subscriptions")
        .select("stripe_customer_id")
        .eq("user_id", req.userId!)
        .single();
      const session = await stripeService.createCheckoutSession({
        plan: req.body.plan,
        billing: req.body.billing,
        userId: req.userId!,
        email: (profile as any)?.email || req.userEmail!,
        customerId: (sub as any)?.stripe_customer_id,
      });
      res.json(session);
    } catch (err) { next(err); }
  },

  async createPaymentIntent(req: Request, res: Response, next: NextFunction) {
    try {
      const intent = await stripeService.createPaymentIntent({
        flow: req.body.flow,
        productId: req.body.productId,
        userId: req.userId!,
      });
      res.json(intent);
    } catch (err) { next(err); }
  },

  async handleWebhook(req: Request, res: Response, next: NextFunction) {
    try {
      const sig = req.headers["stripe-signature"] as string;
      // express.raw fournit un Buffer : on le transmet brut pour la vérification
      // cryptographique de la signature (JSON.stringify le corromprait).
      const event = await stripeService.handleWebhook(req.body as Buffer, sig);

      if (event.type === "checkout.session.completed") {
        const session = event.data.object as any;
        const userId = session.client_reference_id as string | undefined;
        if (!userId || session.payment_status !== "paid") {
          logger.warn("Webhook checkout ignoré : paiement non confirmé ou utilisateur absent");
          return res.json({ received: true });
        }

        const amountEur = typeof session.amount_total === "number" ? session.amount_total / 100 : null;
        let plan = amountEur === null ? null : planForAmountEur(amountEur);

        // Mapping prioritaire depuis le price ID réel de l'abonnement Stripe.
        if (session.subscription) {
          try {
            const priceId = await stripeService.retrieveSubscriptionPriceId(String(session.subscription));
            const fromPrice = priceId ? planForPriceId(priceId) : null;
            if (fromPrice) plan = fromPrice;
          } catch (err) {
            logger.warn(`Impossible de lire le price ID de l'abonnement: ${String(err)}`);
          }
        }

        // Filet de sécurité : métadonnées écrites par le serveur à la création.
        const metadataPlan = session.metadata?.plan as string | undefined;
        if (!plan && metadataPlan && SUBSCRIBABLE_PLANS.has(metadataPlan)) plan = metadataPlan;

        if (plan && SUBSCRIBABLE_PLANS.has(plan)) {
          const { error } = await supabaseAdmin.from("subscriptions").update({
            stripe_subscription_id: session.subscription ? String(session.subscription) : null,
            stripe_customer_id: session.customer ? String(session.customer) : null,
            status: "active",
            plan,
          }).eq("user_id", userId);
          if (error) throw new PaymentError("Écriture abonnement impossible");
          logger.info(`Abonnement ${plan} activé pour ${userId}`);
        } else if (amountEur !== null && packForAmountEur(amountEur)) {
          const packId = packForAmountEur(amountEur)!;
          const { error } = await supabaseAdmin.from("purchases").insert({
            user_id: userId,
            type: "pack",
            item_id: packId,
            item_name: packId,
            amount: amountEur,
            status: "completed",
          });
          if (error) throw new PaymentError("Écriture achat impossible");
          logger.info(`Pack ${packId} délivré à ${userId}`);
        } else {
          // Fail-closed : montant ou plan non reconnu => aucun droit accordé.
          logger.warn(`Webhook Stripe: aucun droit dérivé pour ${userId} (montant=${String(amountEur)})`);
        }
      }
      res.json({ received: true });
    } catch (err) { next(err); }
  },
};
