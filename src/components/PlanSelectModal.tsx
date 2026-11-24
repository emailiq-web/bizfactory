import { useState } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { X, Check, Sparkles, CreditCard, Tag, Percent } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { cn } from "../lib/utils";
import { useTranslation } from "../lib/i18n";
import { SUBSCRIPTION_PLANS, LIFETIME_PACKS } from "../lib/plans";

interface PlanSelectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const subscriptionPlans = SUBSCRIPTION_PLANS.map((p) => ({
  id: p.id,
  name: p.name,
  price: p.monthly,
  yearlyPrice: p.yearly,
  description: p.desc,
  features: p.features,
  icon: p.icon,
  badge: p.badge === "Pour commencer" ? "Free Trial" : p.badge,
  requiresCard: p.id !== "free",
}));

const lifetimePacks = LIFETIME_PACKS.map((p) => ({
  id: p.id, name: p.name, price: p.price, products: p.products, niche: p.niche, badge: p.badge,
}));

export function PlanSelectModal({ open, onOpenChange }: PlanSelectModalProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"subscription" | "packs">("subscription");
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [selectedPlan, setSelectedPlan] = useState("free");
  const [selectedPack, setSelectedPack] = useState<string | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [purchased, setPurchased] = useState(false);
  const [licenseKey, setLicenseKey] = useState("");
  const [error, setError] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] = useState<{ success: boolean; discount?: number; finalAmount?: number; message?: string } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [useTrial, setUseTrial] = useState(true);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponResult(null);
    try {
      const baseAmount = billing === "monthly"
        ? subscriptionPlans.find((p) => p.id === selectedPlan)?.price || 0
        : subscriptionPlans.find((p) => p.id === selectedPlan)?.yearlyPrice || 0;
      const { data: result, error } = await supabase
        .from("coupons")
        .select("code, type, value, active")
        .eq("code", couponCode.trim())
        .eq("active", true)
        .single();
      if (error || !result) {
        setCouponResult({ success: false, message: "Code de coupon invalide" });
        return;
      }
      const discount = result.type === "percentage" ? Math.round(baseAmount * (result.value / 100)) : result.value;
      const finalAmount = Math.max(0, baseAmount - discount);
      setCouponResult({ success: true, discount, finalAmount, message: "Coupon appliqué" });
    } catch {
      setCouponResult({ success: false, message: "Erreur lors de l'application du code" });
    } finally {
      setCouponLoading(false);
    }
  };

  const { user } = useAuth();

  const handlePurchase = async () => {
    setPurchasing(true);
    setError("");

    try {
      if (!user) {
        setError(t("plan_modal.login_required"));
        return;
      }

      // Offre gratuite : la clé est émise par la RPC `activate_free_plan`.
      // Aucune écriture navigateur dans license_keys ou profiles (roles inclus).
      if (tab === "subscription" && selectedPlan === "free") {
        const { data, error: rpcError } = await supabase.rpc("activate_free_plan");
        if (rpcError) throw rpcError;
        const key = (data as { key?: string } | null)?.key;
        if (!key) throw new Error("Impossible de délivrer la clé gratuite");
        setLicenseKey(key);
        onOpenChange(false);
        navigate("/mes-licences");
        return;
      }

      // Offres payantes : le checkout canonique crée un PaymentIntent côté
      // serveur (montant et droits dérivés du catalogue), puis ne délivre la
      // licence qu'après vérification serveur du paiement.
      const productId = tab === "subscription" ? selectedPlan : selectedPack;
      if (!productId || productId === "free") {
        setError("Offre invalide");
        return;
      }
      onOpenChange(false);
      navigate(`/plan-checkout/${productId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPurchasing(false);
    }
  };

  const currentPrice = (plan: typeof subscriptionPlans[0]) =>
    billing === "monthly" ? plan.price : plan.yearlyPrice;

  const selectedPlanData = subscriptionPlans.find((p) => p.id === selectedPlan);
  const baseAmount = selectedPlanData ? currentPrice(selectedPlanData) : 0;
  const displayAmount = couponResult?.finalAmount !== undefined ? couponResult.finalAmount : baseAmount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-sky-400" />
              {t("plan_modal.title")}
            </DialogTitle>
            <button onClick={() => { onOpenChange(false); setPurchased(false); setCouponResult(null); setCouponCode(""); }} className="text-foreground/50 hover:text-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>
        </DialogHeader>

        {purchased ? (
          <m.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <div className="w-16 h-16 mx-auto mb-4 gradient-primary rounded-full flex items-center justify-center">
              <Check className="w-8 h-8 text-foreground" />
            </div>
            <h3 className="font-grotesk text-xl font-bold mb-2">{t("plan_modal.success_title")}</h3>
            <p className="text-foreground/60 mb-6">
              {licenseKey ? t("plan_modal.success_desc") : t("plan_modal.free_active")}
            </p>
            {licenseKey && (
              <div className="glass rounded-lg p-4 mb-6 max-w-sm mx-auto">
                <p className="text-xs text-foreground/50 mb-1">{t("plan_modal.license_key")}</p>
                <p className="font-mono text-lg text-gradient font-bold">{licenseKey}</p>
              </div>
            )}
            <Button onClick={() => { onOpenChange(false); setPurchased(false); }}>{t("common.done")}</Button>
          </m.div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-1 rounded-xl bg-foreground/5 p-1 mb-6">
              <button
                onClick={() => setTab("subscription")}
                className={cn(
                  "flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                  tab === "subscription" ? "gradient-primary text-foreground" : "text-foreground/50 hover:text-foreground"
                )}
              >
                {t("plan_modal.subscription")}
              </button>
              <button
                onClick={() => setTab("packs")}
                className={cn(
                  "flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                  tab === "packs" ? "gradient-primary text-foreground" : "text-foreground/50 hover:text-foreground"
                )}
              >
                {t("plan_modal.lifetime_packs")}
              </button>
            </div>

            {tab === "subscription" && (
              <>
                {/* Billing toggle */}
                <div className="flex items-center justify-center gap-3 mb-6">
                  <span className={cn("text-sm", billing === "monthly" ? "text-foreground" : "text-foreground/50")}>{t("pricing.monthly")}</span>
                  <button
                    onClick={() => setBilling(billing === "monthly" ? "yearly" : "monthly")}
                    className={cn(
                      "relative w-12 h-6 rounded-full transition-colors",
                      billing === "yearly" ? "bg-sky-500" : "bg-foreground/20"
                    )}
                  >
                    <div
                      className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-foreground transition-transform",
                        billing === "yearly" ? "translate-x-7" : "translate-x-1"
                      )}
                    />
                  </button>
                  <span className={cn("text-sm", billing === "yearly" ? "text-foreground" : "text-foreground/50")}>
                    {t("pricing.yearly")} <span className="text-emerald-400">-17%</span>
                  </span>
                </div>

                {/* Plan cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                  {subscriptionPlans.map((plan) => {
                    const Icon = plan.icon;
                    const isSelected = selectedPlan === plan.id;
                    return (
                      <button
                        key={plan.id}
                        onClick={() => { setSelectedPlan(plan.id); setCouponResult(null); }}
                        className={cn(
                          "glass rounded-xl p-5 text-left transition-all duration-200",
                          isSelected && "border-sky-500 shadow-glow"
                        )}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center">
                            <Icon className="w-5 h-5 text-foreground" />
                          </div>
                          {plan.badge && <Badge variant={plan.id === "pro" ? "default" : "success"}>{plan.badge}</Badge>}
                        </div>
                        <h3 className="font-grotesk font-semibold text-lg mb-1">{plan.name}</h3>
                        <div className="mb-3">
                          {couponResult?.success && isSelected && couponResult.finalAmount !== currentPrice(plan) ? (
                            <div className="flex items-baseline gap-2">
                              <span className="text-lg line-through text-foreground/50">€{currentPrice(plan)}</span>
                              <span className="text-2xl font-bold text-emerald-400">€{couponResult.finalAmount}</span>
                              <span className="text-foreground/50 text-sm">{billing === "monthly" ? t("pricing.per_month") : t("pricing.per_year")}</span>
                            </div>
                          ) : (
                            <>
                              <span className="text-2xl font-bold">€{currentPrice(plan)}</span>
                              <span className="text-foreground/50 text-sm">{billing === "monthly" ? t("pricing.per_month") : t("pricing.per_year")}</span>
                            </>
                          )}
                        </div>
                        <ul className="space-y-2">
                          {plan.features.map((f) => (
                            <li key={f} className="flex items-start gap-2 text-sm text-foreground/60">
                              <Check className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
                              {f}
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>

                {/* Trial toggle for paid plans */}
                {selectedPlan !== "free" && (
                  <div className="glass rounded-xl p-4 mb-4">
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useTrial}
                        onChange={() => setUseTrial(!useTrial)}
                        className="w-4 h-4 rounded border-foreground/20 bg-foreground/5 text-sky-500 focus:ring-sky-500"
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-foreground">{t("trial.start_trial")}</span>
                          <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-[10px]">{t("trial.badge")}</Badge>
                        </div>
                        <p className="text-xs text-foreground/60 mt-0.5">
                          {t("trial.card_info")} — {t("trial.cancel_anytime")}
                        </p>
                      </div>
                    </label>
                    {useTrial && (
                      <div className="mt-3 p-3 rounded-lg bg-foreground/5 border border-foreground/10">
                        <div className="flex items-center gap-2 mb-2">
                          <CreditCard className="w-4 h-4 text-sky-400" />
                          <span className="text-xs text-foreground/50">{t("trial.credit_card_required")}</span>
                        </div>
                        <div className="flex gap-2">
                          <div className="flex-1 h-9 rounded-md bg-foreground/5 border border-foreground/10 px-3 flex items-center text-xs text-foreground/50">
                            4242 4242 4242 4242
                          </div>
                          <div className="w-16 h-9 rounded-md bg-foreground/5 border border-foreground/10 px-3 flex items-center text-xs text-foreground/50">
                            MM/AA
                          </div>
                          <div className="w-14 h-9 rounded-md bg-foreground/5 border border-foreground/10 px-3 flex items-center text-xs text-foreground/50">
                            CVC
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Coupon code input */}
                <div className="glass rounded-xl p-4 mb-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Tag className="w-4 h-4 text-sky-400" />
                    <span className="text-sm text-foreground/70">{t("coupon.title")}</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder={t("coupon.placeholder")}
                      className="flex-1 h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleApplyCoupon}
                      disabled={couponLoading || !couponCode.trim()}
                      className="gap-1"
                    >
                      {couponLoading ? t("common.loading") : <><Percent className="w-3.5 h-3.5" /> {t("coupon.apply")}</>}
                    </Button>
                  </div>
                  {couponResult && (
                    <div className={cn("mt-2 text-xs flex items-center gap-1", couponResult.success ? "text-emerald-400" : "text-red-400")}>
                      {couponResult.success ? <><Check className="w-3 h-3" /> {t("coupon.applied")} ({couponResult.discount}€)</> : couponResult.message}
                    </div>
                  )}
                </div>
              </>
            )}

            {tab === "packs" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                {lifetimePacks.map((pack) => (
                  <button
                    key={pack.id}
                    onClick={() => setSelectedPack(pack.id)}
                    className={cn(
                      "glass rounded-xl p-5 text-left transition-all duration-200",
                      selectedPack === pack.id && "border-sky-500 shadow-glow"
                    )}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Badge>{pack.badge}</Badge>
                      <span className="text-xs text-foreground/60">{pack.products} {t("pricing.products")}</span>
                    </div>
                    <h3 className="font-grotesk font-semibold text-lg">{pack.name}</h3>
                    <p className="text-sm text-foreground/50 mb-1">{pack.niche}</p>
                    <div className="text-2xl font-bold">${pack.price}</div>
                    <p className="text-xs text-emerald-400">{t("pricing.lifetime_access")}</p>
                  </button>
                ))}
              </div>
            )}

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center">
                {error}
              </div>
            )}

            <Button
              size="lg"
              className="w-full gap-2"
              onClick={handlePurchase}
              disabled={purchasing || (tab === "packs" && !selectedPack)}
            >
              {purchasing ? (
                <>{t("common.loading")}</>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  {tab === "subscription"
                    ? selectedPlan === "free"
                      ? t("pricing.start_free")
                      : useTrial
                        ? t("trial.start_trial")
                        : `${t("plan_modal.subscribe")} - $${displayAmount}`
                    : `${t("plan_modal.buy_pack")} - $${lifetimePacks.find((p) => p.id === selectedPack)?.price}`}
                </>
              )}
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
