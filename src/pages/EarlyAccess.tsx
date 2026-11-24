import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Sparkles, TrendingDown } from "lucide-react";
import { EarlyAccessShell } from "../components/EarlyAccessShell";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import { useAuth } from "../context/AuthContext";
import { data as base44 } from "../lib/data/index";
import {
  EARLY_ACCESS_DISCOUNT_RATE,
  EARLY_ACCESS_PRICE_EUR,
  EARLY_ACCESS_STATUS_EVENT,
  discountedMonthlyPrice,
  enterEarlyAccessFocus,
  exitEarlyAccessFocus,
  hasEarlyAccess,
  refreshEarlyAccessStatus,
} from "../lib/earlyAccess";
import { SUBSCRIPTION_PLANS } from "../lib/plans";

const euro = (value: number) =>
  new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2,
  }).format(value);

const monthlyPlans = SUBSCRIPTION_PLANS.filter((plan) => plan.monthly > 0);

export default function EarlyAccess() {
  const navigate = useNavigate();
  const location = useLocation();
  const verifyEmail = (location.state as { verifyEmail?: string } | null)?.verifyEmail;
  const { user: authUser } = useAuth();
  const localUser = base44.auth.getCurrentUser();
  const userId = authUser?.id || localUser?.id;
  const [, setStatusVersion] = useState(0);
  const eligible = hasEarlyAccess(userId);

  // L'éligibilité vient de la RPC serveur ; on suit les mises à jour du cache.
  useEffect(() => {
    const sync = () => setStatusVersion((value) => value + 1);
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
    return () => window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
  }, []);
  useEffect(() => {
    if (userId) void refreshEarlyAccessStatus(userId);
  }, [userId]);

  // Ouvrir l'offre directement par URL active aussi le parcours isolé.
  useEffect(() => {
    enterEarlyAccessFocus();
  }, []);

  const continueToCheckout = () => {
    if (!eligible) {
      navigate("/plan-checkout/early_access");
      return;
    }
    // Sortie explicite : l'utilisateur a fini le parcours, il peut voir les tarifs.
    exitEarlyAccessFocus();
    navigate("/pricing");
  };

  return (
    <EarlyAccessShell>
      {verifyEmail && (
        <div
          role="status"
          className="mb-8 rounded-xl border border-foreground/15 bg-foreground/[0.03] px-4 py-3 text-sm leading-relaxed text-foreground/70"
        >
          Votre compte a été créé. Confirmez l'adresse{" "}
          <strong className="font-medium text-foreground">{verifyEmail}</strong> depuis votre boîte
          mail, puis revenez finaliser l'accès anticipé.
        </div>
      )}

      <div className="text-center space-y-3 sm:space-y-4">
        <Badge className="bg-foreground/10 text-foreground/80 border-foreground/20 hover:bg-foreground/10">
          Offre d'accès anticipé
        </Badge>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold font-grotesk">
          Accès anticipé BizFactory
        </h1>
        <p className="mx-auto max-w-2xl text-foreground/70">
          {euro(EARLY_ACCESS_PRICE_EUR)} payés une seule fois. Ensuite, -60 % sur tous les
          abonnements mensuels souscrits après cet achat.
        </p>
        <p className="text-xs text-foreground/70">
          Paiement unique : aucun abonnement n'est prélevé à cette étape.
        </p>
      </div>

      <div className="mt-8 sm:mt-14 grid gap-6 lg:grid-cols-2">
        <Card className="border-foreground/10 bg-gradient-to-br from-foreground/[0.06] to-foreground/[0.02]">
          <CardHeader className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-foreground/5 border border-foreground/10">
                <Sparkles className="h-6 w-6 text-foreground/70" />
              </div>
              <div>
                <h2 className="font-grotesk text-xl font-semibold">Accès anticipé</h2>
                <p className="text-xs text-foreground/70">Paiement unique</p>
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-5xl font-semibold">{euro(EARLY_ACCESS_PRICE_EUR)}</span>
              <span className="text-sm text-foreground/70">une fois</span>
            </div>
            <ul className="space-y-3 pt-2">
              {[
                `${euro(EARLY_ACCESS_PRICE_EUR)} une seule fois`,
                `-${EARLY_ACCESS_DISCOUNT_RATE * 100} % sur les abonnements mensuels souscrits après`,
                "Applicable à Starter, Pro et Enterprise",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-foreground/70">
                  <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button className="w-full py-2.5 text-sm rounded-xl" onClick={continueToCheckout}>
              {eligible ? "Voir les tarifs remisés" : "Obtenir l'accès anticipé"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
            {eligible && (
              <p className="text-center text-xs text-emerald-700 dark:text-emerald-400">
                Accès anticipé actif sur ce compte.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-foreground/10">
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2">
              <TrendingDown className="h-5 w-5 text-emerald-400/80" />
              <h2 className="font-grotesk text-xl font-semibold">
                Vos abonnements mensuels après l'achat
              </h2>
            </div>
            <p className="text-sm text-foreground/70">
              Prix mensuels applicables une fois l'accès anticipé obtenu.
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {monthlyPlans.map((plan) => (
              <div
                key={plan.id}
                className="flex items-center justify-between rounded-lg border border-foreground/10 bg-foreground/[0.02] px-4 py-3"
              >
                <span className="text-sm font-medium">{plan.name}</span>
                <div className="flex items-baseline gap-2">
                  <span className="text-sm text-foreground/70 line-through">
                    {euro(plan.monthly)}
                  </span>
                  <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                    {euro(discountedMonthlyPrice(plan.monthly))}
                  </span>
                  <span className="text-xs text-foreground/70">/mois</span>
                </div>
              </div>
            ))}
            <p className="pt-2 text-xs leading-relaxed text-foreground/70">
              Les abonnements annuels et les packs à vie restent à leur prix initial.
            </p>
          </CardContent>
        </Card>
      </div>
    </EarlyAccessShell>
  );
}
