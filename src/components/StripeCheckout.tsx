import { useState } from "react";
import { CreditCard, Lock, Check, Loader2, Zap, Store, Crown } from "lucide-react";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { useTranslation } from "../lib/i18n";
import { createCheckoutSession, STRIPE_PLANS } from "../lib/stripe";
import { cn } from "../lib/utils";

const _plans = [
  {
    id: "starter" as const,
    icon: Zap,
    nameKey: "pricing.plan_starter_name",
    descKey: "pricing.plan_starter_desc",
    badge: null,
    features: ["1 Store", "10 AI Credits/mo", "Basic analytics", "Community support"],
  },
  {
    id: "pro" as const,
    icon: Store,
    nameKey: "pricing.plan_pro_name",
    descKey: "pricing.plan_pro_desc",
    badge: "Popular",
    features: ["3 Stores", "50 AI Credits/mo", "Custom domain", "Pack access", "Priority support"],
  },
  {
    id: "enterprise" as const,
    icon: Crown,
    nameKey: "pricing.plan_enterprise_name",
    descKey: "pricing.plan_enterprise_desc",
    badge: "Best Value",
    features: ["Unlimited stores", "Unlimited AI", "White-label", "API access", "Dedicated manager"],
  },
];
const plans = _plans;

export function StripeCheckout() {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<"starter" | "pro" | "enterprise">("pro");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubscribe = async () => {
    setLoading(true);
    setError(null);
    try {
      const session = await createCheckoutSession(selected);
      if (session?.url?.startsWith("https://checkout.stripe.com/")) {
        window.location.href = session.url;
      } else {
        setError("Stripe n'a pas renvoyé de lien de paiement. Aucun abonnement n'a été créé.");
      }
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Impossible de préparer le paiement. Réessayez.");
    } finally {
      setLoading(false);
    }
  };

  const amount = STRIPE_PLANS[selected].amount / 100;

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h2 className="font-grotesk text-2xl font-bold mb-2">
          {t("pricing.title")}
        </h2>
        <p className="text-foreground/50 text-sm">{t("pricing.subtitle")}</p>
      </div>

      <div className="grid md:grid-cols-3 gap-4 max-w-4xl mx-auto">
        {plans.map((plan) => {
          const Icon = plan.icon;
          const isSelected = selected === plan.id;
          const planAmount = STRIPE_PLANS[plan.id].amount / 100;
          return (
            <button
              key={plan.id}
              onClick={() => setSelected(plan.id)}
              className={cn(
                "relative text-left p-5 rounded-xl border transition-all",
                isSelected
                  ? "border-sky-500/50 bg-sky-500/5 glow-primary"
                  : "border-foreground/10 bg-foreground/[0.02] hover:border-foreground/20"
              )}
            >
              {plan.badge && (
                <Badge className="mb-2" variant={plan.badge === "Popular" ? "default" : "secondary"}>
                  {plan.badge}
                </Badge>
              )}
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-5 h-5 text-foreground/70" />
                <h3 className="font-grotesk font-semibold">{t(plan.nameKey)}</h3>
              </div>
              <div className="text-2xl font-bold mb-1">
                {planAmount.toFixed(0)}
                <span className="text-sm text-foreground/60 font-normal">€ /mois</span>
              </div>
              <ul className="space-y-1.5 mt-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-1.5 text-xs text-foreground/50">
                    <Check className="w-3 h-3 text-sky-400 shrink-0" /> {f}
                  </li>
                ))}
              </ul>
              {isSelected && (
                <div className="absolute top-2 right-2 w-5 h-5 bg-sky-500 rounded-full flex items-center justify-center">
                  <Check className="w-3 h-3 text-foreground" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="max-w-md mx-auto">
        <Button
          onClick={handleSubscribe}
          disabled={loading}
          size="lg"
          className="w-full gap-2 text-base"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
          ) : (
            <><CreditCard className="w-4 h-4" /> Payer {amount.toFixed(2)} €/mois</>
          )}
        </Button>
        {error && <p className="mt-3 text-center text-sm text-red-600" role="alert">{error}</p>}
        <p className="flex items-center justify-center gap-1 text-xs text-foreground/50 mt-3">
          <Lock className="w-3 h-3" /> Paiement sécurisé • Résiliation à tout moment
        </p>
      </div>
    </div>
  );
}
