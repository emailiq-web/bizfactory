import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, useSearchParams, Link, Navigate } from "react-router-dom";
import { AnimatePresence, m } from "framer-motion";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import {
  ArrowLeft, ArrowRight, Bitcoin, Check, Copy, CreditCard,
  Info, Loader2, Lock, Mail, PartyPopper,
  Shield, Sparkles, Store, Wallet, Zap,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { EarlyAccessFooter, EarlyAccessTopbar } from "../components/EarlyAccessShell";
import { PaymentSuccessAnimation } from "../components/PaymentSuccessAnimation";
import { useAuth } from "../context/AuthContext";
import { data as base44 } from "../lib/data/index";
import { persistUser } from "../lib/data/helpers";
import { confirmPayment, createCheckoutSession, createPaymentIntent, getStripe, isStripeConfigured, isStripeTestMode, type CheckoutFlow } from "../lib/stripe";
import { PACK_PRICES, SUBSCRIPTION_PLANS } from "../lib/plans";
import {
  EARLY_ACCESS_CHECKOUT_PATH,
  EARLY_ACCESS_PRICE_EUR,
  EARLY_ACCESS_PRODUCT_ID,
  EARLY_ACCESS_STATUS_EVENT,
  applyEarlyAccessStatus,
  exitEarlyAccessFocus,
  hasEarlyAccess,
  monthlyPriceFor,
  refreshEarlyAccessStatus,
} from "../lib/earlyAccess";
import "./PlanCheckout.css";

type PaymentMethod = "card" | "paypal" | "crypto";

const plans = SUBSCRIPTION_PLANS.map((p) => ({
  id: p.id,
  name: p.name,
  price: p.monthly,
  icon: p.icon,
  color: p.color,
}));

/* Contenus français — les libellés sources restent en anglais dans plans.ts. */
const PLAN_CONTENT: Record<string, { desc: string; badge: string; features: string[] }> = {
  free: {
    desc: "Découvrez l'e-commerce IA gratuitement. Aucune carte bancaire requise, zéro risque.",
    badge: "Pour commencer",
    features: ["1 boutique", "3 crédits IA offerts", "Analyses essentielles", "Accès à la communauté", "Produits limités"],
  },
  starter: {
    desc: "Le plan idéal pour lancer votre boutique : génération IA, outils marketing et support réactif.",
    badge: "Le plus choisi",
    features: ["1 boutique", "10 crédits IA / mois", "Analyses essentielles", "Support communautaire", "Catalogue produit standard", "Support par e-mail"],
  },
  pro: {
    desc: "Le plan croissance : plusieurs boutiques, domaine personnalisé, marketing IA et support prioritaire.",
    badge: "Meilleur rapport qualité-prix",
    features: ["3 boutiques", "50 crédits IA / mois", "Nom de domaine personnalisé", "Accès aux packs", "Support prioritaire", "Analyses avancées", "Membres d'équipe"],
  },
  enterprise: {
    desc: "L'échelle sans limites : boutiques et crédits IA illimités, marque blanche, API et manager dédié.",
    badge: "Premium",
    features: ["Boutiques illimitées", "Crédits IA illimités", "Marque blanche", "Accès API", "SLA", "Manager dédié", "Intégrations sur mesure"],
  },
};

const PACK_CONTENT: Record<string, { desc: string; badge: string; features: string[]; icon: typeof Store }> = {
  pack_fashion: {
    desc: "Une collection mode complète, prête à vendre, avec 28 produits premium sélectionnés.",
    badge: "Meilleure vente",
    icon: Store,
    features: ["28 produits mode", "Fiches produits optimisées", "Visuels inclus", "Accès à vie", "Mises à jour incluses"],
  },
  pack_tech: {
    desc: "35 produits tech innovants avec fiches techniques et tableaux comparatifs.",
    badge: "Premium",
    icon: Zap,
    features: ["35 produits tech", "Fiches techniques détaillées", "Tableaux comparatifs", "Accès à vie", "Mises à jour incluses"],
  },
  pack_wellness: {
    desc: "24 produits bien-être pour le marché du self-care, prêts à être publiés.",
    badge: "Populaire",
    icon: Sparkles,
    features: ["24 produits bien-être", "Textes optimisés SEO", "Visuels inclus", "Accès à vie", "Mises à jour incluses"],
  },
  pack_home: {
    desc: "26 produits de décoration pour une boutique maison dès le premier jour.",
    badge: "Petit prix",
    icon: Store,
    features: ["26 produits décoration", "Fiches produits optimisées", "Visuels inclus", "Accès à vie", "Mises à jour incluses"],
  },
};

const PACK_NAMES: Record<string, string> = {
  pack_fashion: "Fashion Empire Pro",
  pack_tech: "Tech Titans Bundle",
  pack_wellness: "Wellness & Self-Care",
  pack_home: "Home Decor Collection",
};

const EARLY_ACCESS_CONTENT = {
  desc: "35 € payés une seule fois, puis -60 % sur tous les abonnements mensuels souscrits après cet achat.",
  badge: "Accès anticipé",
  features: [
    "35 € une seule fois",
    "-60 % sur les abonnements mensuels souscrits après",
    "Applicable à Starter, Pro et Enterprise",
  ],
};

const paymentMethods: { id: PaymentMethod; label: string; desc: string; icon: typeof CreditCard; available: boolean }[] = [
  { id: "card", label: "Carte bancaire", desc: "Visa, Mastercard, Amex", icon: CreditCard, available: true },
  { id: "paypal", label: "PayPal", desc: "Proposé par Stripe si activé sur le compte marchand", icon: Wallet, available: true },
  // Aucune adresse ni confirmationManuelle : sans PaymentIntent Stripe vérifié,
  // aucun accès ni licence n'est délivré. Le moyen reste affiché mais bloqué.
  { id: "crypto", label: "Crypto-monnaie", desc: "Bientôt disponible", icon: Bitcoin, available: false },
];

const euro = (value: number) =>
  new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 2 }).format(value);

/* Pied de page local, entièrement français (le Footer partagé ne l'est pas). */
function CheckoutFooter() {
  return (
    <footer className="bf-co__footer">
      <div className="bf-co__footer-inner">
        <div className="bf-co__footer-brand">
          <span className="bf-co__footer-mark">b</span>
          <span>BizFactory</span>
        </div>
        <p>Génération de boutiques e-commerce par IA.</p>
        <nav aria-label="Liens de pied de page">
          <Link to="/pricing">Tarifs</Link>
          <Link to="/packs">Packs</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/legal/mentions-legales">Mentions légales</Link>
          <Link to="/legal/confidentialite">Confidentialité</Link>
          <Link to="/legal/cgv">CGV</Link>
        </nav>
        <p className="bf-co__footer-copy">© 2026 BizFactory. Tous droits réservés.</p>
      </div>
    </footer>
  );
}

/* ─── Traitement du paiement ─── */
function ProcessingOverlay() {
  return (
    <div className="bf-co-overlay" role="status" aria-live="polite">
      <div className="bf-co-overlay__card">
        <div className="bf-co-overlay__spinner" />
        <h3>Traitement du paiement</h3>
        <p>Veuillez patienter, nous préparons votre licence…</p>
        <div className="bf-co-overlay__bar"><i /></div>
      </div>
    </div>
  );
}

/* ─── Écran de licence (après l'animation) ─── */
function SuccessView({ licenseKey, productName, email, amount, method, isEarlyAccess }: {
  licenseKey: string;
  productName: string;
  email: string;
  amount: number;
  method: PaymentMethod;
  isEarlyAccess: boolean;
}) {
  const navigate = useNavigate();
  const [keyCopied, setKeyCopied] = useState(false);

  const steps = isEarlyAccess
    ? [
        "Paiement confirmé par Stripe",
        "Éligibilité enregistrée sur votre compte",
        "Référence d'achat générée",
        "Prêt à choisir un abonnement",
      ]
    : [
        "Paiement confirmé par Stripe",
        "Clé de licence générée",
        "E-mail de confirmation demandé",
        "Licence activée sur votre compte",
      ];

  const copyKey = () => {
    navigator.clipboard?.writeText(licenseKey);
    setKeyCopied(true);
    setTimeout(() => setKeyCopied(false), 2000);
  };

  return (
    <div className="bf-co__success">
      <div className="bf-co__success-mark"><PartyPopper size={30} /></div>
      <h1 className="bf-co__title">{isEarlyAccess ? "Accès anticipé activé !" : "Paiement réussi !"}</h1>
      <p className="bf-co__subtitle">
        {isEarlyAccess ? (
          <>
            Merci pour votre achat de <strong>{productName}</strong>. La remise de -60 % est
            active sur les abonnements mensuels souscrits avec ce compte.
          </>
        ) : (
          <>
            Merci pour votre achat de <strong>{productName}</strong>. Votre licence est déjà
            active sur votre compte ; votre clé est affichée ci-dessous et retrouvable dans « Mes licences ».
          </>
        )}
      </p>

      <ul className="bf-co__features" style={{ textAlign: "left" }}>
        {steps.map((label) => (
          <li key={label}>
            <Check size={16} strokeWidth={3} />
            <span>{label}</span>
          </li>
        ))}
      </ul>

      <div className="bf-co__key">
        <div>
          <div className="bf-co__eyebrow" style={{ marginBottom: 4 }}>
            {isEarlyAccess ? "Votre référence d'achat" : "Votre clé de licence"}
          </div>
          <code>{licenseKey}</code>
        </div>
        <button type="button" className="bf-co__copy" onClick={copyKey}>
          {keyCopied ? <><Check size={13} /> Copiée</> : <><Copy size={13} /> Copier</>}
        </button>
      </div>

      <div className="bf-co__mail">
        <Mail size={20} color="var(--bf-co-violet)" />
        <div className="bf-co__mail-text">
          <strong>Votre paiement de {euro(amount)}</strong>
          Un e-mail de confirmation a été demandé pour {email || "votre adresse e-mail"}. Le reçu est géré par Stripe ; vérifiez votre boîte de réception.
        </div>
      </div>

      <div className="bf-co__actions">
        {isEarlyAccess ? (
          <button
            type="button"
            className="bf-co__btn bf-co__btn--full"
            onClick={() => {
              // Sortie explicite : l'utilisateur quitte l'offre pour voir ses tarifs.
              exitEarlyAccessFocus();
              navigate("/pricing");
            }}
          >
            <Sparkles size={16} /> Voir les tarifs remisés <ArrowRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            className="bf-co__btn bf-co__btn--full"
            // La licence est déjà active côté serveur (RPC issue_payment_license) :
            // renvoyer vers /license-activation produirait « clé déjà utilisée ».
            onClick={() => navigate("/dashboard")}
          >
            <Shield size={16} /> Aller au tableau de bord <ArrowRight size={16} />
          </button>
        )}
        <button
          type="button"
          className="bf-co__btn bf-co__btn--ghost"
          onClick={() => navigate(isEarlyAccess ? "/acces-anticipe" : "/mes-licences")}
        >
          {isEarlyAccess ? "Retour à l'offre" : "Voir mes licences"}
        </button>
      </div>

      <p className="bf-co__legal" style={{ marginTop: 18 }}>
        Payé par {method === "paypal" ? "PayPal" : method === "crypto" ? "crypto-monnaie" : "carte bancaire"} · Référence {licenseKey}
      </p>
    </div>
  );
}

/* ─── Formulaire Stripe ─── */
function StripePaymentForm({ amount, method, buyerId, isEarlyAccess, onBack, onProcessing }: {
  amount: number;
  method: PaymentMethod;
  buyerId: string;
  isEarlyAccess: boolean;
  onBack: () => void;
  onProcessing: (value: boolean) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) {
      setError("Le formulaire de paiement n'est pas prêt. Réessayez.");
      return;
    }
    if (!buyerId) {
      navigate(
        isEarlyAccess
          ? `/login?next=${encodeURIComponent(EARLY_ACCESS_CHECKOUT_PATH)}`
          : "/login",
      );
      return;
    }

    setProcessing(true);
    onProcessing(true);
    setError(null);

    try {
      // Stripe ajoute lui-même le PaymentIntent à l'URL de retour.
      const returnUrl = `${window.location.origin}${window.location.pathname}`;
      const { error: stripeError } = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: returnUrl },
        redirect: "always",
      });
      if (stripeError) {
        setError(stripeError.message || "Le paiement a été refusé.");
        setProcessing(false);
        onProcessing(false);
      }
      // Succès : Stripe redirige vers returnUrl. Aucun accès n'est accordé ici.
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le paiement a échoué.");
      setProcessing(false);
      onProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <div className="bf-co__notice" role="alert">{error}</div>
      )}
      <PaymentElement
        options={{
          layout: { type: "tabs", defaultCollapsed: false },
          paymentMethodOrder: method === "paypal" ? ["paypal", "card"] : ["card", "paypal"],
        }}
      />
      <p className="bf-co__legal" style={{ justifyContent: "flex-start" }}>
        <Lock size={13} /> Paiement sécurisé par <strong>Stripe</strong>
      </p>
      <div className="bf-co__actions">
        <button type="button" className="bf-co__btn bf-co__btn--ghost" onClick={onBack} disabled={processing}>
          <ArrowLeft size={16} /> Retour
        </button>
        <button type="submit" className="bf-co__btn bf-co__btn--full" disabled={processing || !stripe || !elements}>
          {processing ? <Loader2 size={16} className="bf-co-spin" /> : <Lock size={16} />}
          {processing ? "Redirection vers Stripe…" : `Payer ${euro(amount)}`}
        </button>
      </div>
    </form>
  );
}

/* ─── Page checkout ─── */
export default function PlanCheckout() {
  const { planId } = useParams<{ planId: string }>();
  const { user, isLoading } = useAuth();
  if (planId === "free") {
    if (isLoading) return <p role="status">Chargement de votre session…</p>;
    return <Navigate replace to={user ? "/dashboard" : "/register?next=%2Fdashboard"} />;
  }
  return <PlanCheckoutForProduct key={planId} planId={planId} />;
}

function PlanCheckoutForProduct({ planId }: { planId?: string }) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user: authUser, isLoading: authLoading } = useAuth();
  const buyerId = authUser?.id || "";
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [serverAmount, setServerAmount] = useState<number | null>(null);
  const [intentError, setIntentError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [step, setStep] = useState<"review" | "payment">("review");
  const [licenseKey, setLicenseKey] = useState<string | null>(null);
  const [showAnimation, setShowAnimation] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const [subscriptionError, setSubscriptionError] = useState<string | null>(null);
  const [confirmationAttempt, setConfirmationAttempt] = useState(0);
  const [, setEarlyAccessVersion] = useState(0);
  const confirmingRef = useRef<string | null>(null);

  const isPack = planId?.startsWith("pack_");
  const isEarlyAccess = planId === EARLY_ACCESS_PRODUCT_ID;
  const plan = plans.find((p) => p.id === planId);
  const isRecurringPlan = Boolean(plan && plan.id !== "free");
  const earlyAccessActive = hasEarlyAccess(buyerId);
  const amount = isEarlyAccess
    ? EARLY_ACCESS_PRICE_EUR
    : isPack
      ? PACK_PRICES[planId || ""] || 0
      : plan
        ? monthlyPriceFor(plan.price, earlyAccessActive)
        : 0;
  const content = isEarlyAccess
    ? EARLY_ACCESS_CONTENT
    : isPack
      ? PACK_CONTENT[planId || ""]
      : PLAN_CONTENT[planId || ""];
  const email = authUser?.email || "";
  const productName = isEarlyAccess
    ? "Accès anticipé"
    : isPack
      ? PACK_NAMES[planId || ""] || planId || "Pack BizFactory"
      : plan?.name || planId || "Offre BizFactory";
  const flow: CheckoutFlow = isEarlyAccess ? "early_access" : "pack";
  // Le serveur renvoie un montant en centimes ; l'affichage attend des euros.
  const paidAmountEur = serverAmount === null ? amount : serverAmount / 100;
  const hasPaymentReturn = searchParams.has("payment_intent");
  // Une ancienne URL peut contenir le marqueur historique avant l'ID ajouté par Stripe.
  const returnedIntent = searchParams.getAll("payment_intent")
    .find((value) => /^pi_[A-Za-z0-9]+$/.test(value));

  useEffect(() => {
    if (!buyerId) return;
    const refresh = () => { void refreshEarlyAccessStatus(buyerId); };
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, refresh);
    void refreshEarlyAccessStatus(buyerId).then(() => setEarlyAccessVersion((version) => version + 1));
    return () => window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, refresh);
  }, [buyerId]);

  useEffect(() => {
    if (!planId) {
      navigate("/pricing");
      return;
    }
    if (authLoading) return;
    if (!buyerId && (amount > 0 || returnedIntent)) {
      const next = returnedIntent
        ? `/plan-checkout/${encodeURIComponent(planId)}?payment_intent=${returnedIntent}`
        : isEarlyAccess ? EARLY_ACCESS_CHECKOUT_PATH : null;
      navigate(next ? `/login?next=${encodeURIComponent(next)}` : "/login", { replace: true });
      return;
    }
    if (
      step === "payment" && !isRecurringPlan && !hasPaymentReturn && method !== "crypto" && !clientSecret && !intentError &&
      amount > 0 && buyerId
    ) {
      createPaymentIntent(flow, planId)
        .then((result) => {
          setClientSecret(result.clientSecret);
          setServerAmount(result.amount);
        })
        .catch((err) => {
          setIntentError(
            err instanceof Error && err.message
              ? `Impossible de préparer le paiement : ${err.message}`
              : "Impossible de préparer le paiement. Réessayez.",
          );
        });
    }
  }, [planId, isEarlyAccess, isRecurringPlan, flow, step, method, amount, clientSecret, intentError, buyerId, authLoading, hasPaymentReturn, returnedIntent, navigate]);

  const startSubscriptionCheckout = async () => {
    if (!buyerId || !plan || !isRecurringPlan || subscriptionLoading) return;
    setSubscriptionLoading(true);
    setSubscriptionError(null);
    try {
      const session = await createCheckoutSession(plan.id as "starter" | "pro" | "enterprise");
      if (!session.url || !session.url.startsWith("https://checkout.stripe.com/")) {
        throw new Error("Stripe n'a pas renvoyé de lien de paiement valide.");
      }
      window.location.assign(session.url);
    } catch (error) {
      setSubscriptionError(error instanceof Error ? error.message : "Impossible d'ouvrir le paiement Stripe. Réessayez.");
      setSubscriptionLoading(false);
    }
  };

  // Retour de Stripe : aucun accès n'est accordé avant cette vérification serveur.
  useEffect(() => {
    if (!returnedIntent || !buyerId || !planId || authLoading) return;
    if (confirmingRef.current === returnedIntent) return;
    confirmingRef.current = returnedIntent;
    // `confirmingRef` est l'unique garde anti-doublon : StrictMode remonte
    // l'effet en dev, et un flag `cancelled` posé par le nettoyage simulé
    // empêcherait d'appliquer le résultat puis de réinitialiser `processing`.
    // La confirmation serveur est idempotente : appliquer le résultat reste sûr.
    setProcessing(true);
    setConfirmError(null);

    confirmPayment(returnedIntent, planId)
      .then((result) => {
        const reference = isEarlyAccess ? result.reference : result.licenseKey;
        if (
          result.status !== "succeeded" || result.productId !== planId ||
          (result.earlyAccess === true) !== isEarlyAccess || !reference ||
          !Number.isSafeInteger(result.amount) || result.amount <= 0 ||
          (isEarlyAccess && (result.amount !== EARLY_ACCESS_PRICE_EUR * 100 || !result.grantedAt))
        ) {
          throw new Error("Réponse de paiement incomplète ou incompatible avec cette offre.");
        }
        if (isEarlyAccess) {
          applyEarlyAccessStatus(buyerId, {
            granted: true,
            grantedAt: result.grantedAt ?? null,
            reference,
          });
        } else {
          const user = base44.auth.getCurrentUser();
          if (user?.id === buyerId) {
            user.license_key = reference;
            persistUser(user);
          }
        }
        // Aucun e-mail n'est envoyé depuis le navigateur : le reçu est émis
        // uniquement par le webhook Stripe signé, après vérification du paiement.
        setServerAmount(result.amount);
        setLicenseKey(reference);
        setShowAnimation(true);
        setSearchParams({}, { replace: true });
      })
      .catch((err) => {
        confirmingRef.current = null;
        setConfirmError(
          err instanceof Error && err.message
            ? `Confirmation impossible : ${err.message}`
            : "Confirmation impossible. Contactez le support avec votre référence de paiement.",
        );
      })
      .finally(() => {
        setProcessing(false);
      });
  }, [returnedIntent, buyerId, planId, authLoading, isEarlyAccess, confirmationAttempt, setSearchParams]);

  if (!planId) return null;

  const ProductIcon = isEarlyAccess ? Sparkles : isPack ? PACK_CONTENT[planId]?.icon || Store : plan?.icon || Zap;
  const badge = content?.badge || (isPack ? "Pack à vie" : "Abonnement");
  const desc = content?.desc || "Votre produit BizFactory est prêt.";
  const features = content?.features || [];
  const methodLabel = paymentMethods.find((pm) => pm.id === method)?.label || "Carte bancaire";

  const summary = (
    <div className="bf-co__card bf-co__side">
      <p className="bf-co__eyebrow">Votre commande</p>
      <h2 className="bf-co__title" style={{ fontSize: 22 }}>Récapitulatif</h2>
      <div className="bf-co__sum-line">
        <span>
          {isEarlyAccess ? "Offre" : isPack ? "Pack à vie" : "Abonnement"} {productName}
        </span>
        <strong>{euro(amount)}</strong>
      </div>
      {!isEarlyAccess && !isPack && earlyAccessActive && plan && (
        <div className="bf-co__sum-line">
          <span>Prix mensuel initial <s>{euro(plan.price)}</s> · Accès anticipé</span>
          <strong style={{ color: "var(--bf-co-green)" }}>-60 %</strong>
        </div>
      )}
      <div className="bf-co__sum-line">
        <span>Sous-total</span>
        <strong>{euro(amount)}</strong>
      </div>
      <div className="bf-co__sum-line">
        <span>TVA</span>
        <strong style={{ color: "var(--bf-co-green)" }}>Incluse</strong>
      </div>
      <div className="bf-co__sum-total">
        <span>Total à payer</span>
        <b>{euro(amount)}</b>
      </div>
      <p style={{ margin: "8px 0 0", fontSize: 12, color: "var(--bf-co-muted)" }}>
        {isEarlyAccess
          ? "Paiement unique · -60 % sur les abonnements mensuels suivants"
          : isPack
            ? "Paiement unique · Accès à vie"
            : "Facturé chaque mois · Sans engagement"}
      </p>

      <ul className="bf-co__guarantees">
        <li><Shield size={15} /> Paiement chiffré et sécurisé par Stripe</li>
        <li><Check size={15} /> {isEarlyAccess ? "Remise enregistrée après confirmation Stripe" : "Clé générée après confirmation Stripe"}</li>
        <li><Lock size={15} /> {isEarlyAccess ? "Sans abonnement à résilier" : isPack ? "Accès définitif à votre pack" : "Résiliation possible à tout moment"}</li>
      </ul>

      <p className="bf-co__help">
        Une question avant de payer ? <a href="mailto:contact@bizfactory.fr">Contactez-nous</a>, nous répondons rapidement.
      </p>
    </div>
  );

  if (licenseKey) {
    return (
      <div className="bf-co">
        {isEarlyAccess ? <EarlyAccessTopbar /> : <Navbar />}
        {showAnimation && (
          <div className="bf-co-animation-layer">
            <PaymentSuccessAnimation
              planName={productName}
              amount={paidAmountEur}
              paymentMethod={method}
              reference={licenseKey}
              onComplete={() => setShowAnimation(false)}
            />
          </div>
        )}
        <div className="bf-co__inner" style={{ paddingTop: 30 }}>
          <SuccessView
            licenseKey={licenseKey}
            productName={productName}
            email={email}
            amount={paidAmountEur}
            method={method}
            isEarlyAccess={isEarlyAccess}
          />
        </div>
        {isEarlyAccess ? <EarlyAccessFooter /> : <CheckoutFooter />}
      </div>
    );
  }

  return (
    <div className="bf-co">
      {isEarlyAccess ? <EarlyAccessTopbar /> : <Navbar />}
      {processing && <ProcessingOverlay />}

      {searchParams.get("checkout") === "cancelled" && (
        <div className="bf-co__inner" role="status">
          <div className="bf-co__notice" style={{ marginBottom: 0 }}>
            Le paiement a été annulé. Aucun abonnement n’a été créé.
          </div>
        </div>
      )}

      <div className="bf-co__inner">
        {confirmError && (
          <div className="bf-co__notice" role="alert" style={{ marginBottom: 16 }}>
            {confirmError} Conservez la référence de paiement Stripe pour le support.
          </div>
        )}
        {hasPaymentReturn && !returnedIntent && (
          <div className="bf-co__notice" role="alert" style={{ marginBottom: 16 }}>
            Référence de paiement Stripe invalide.
          </div>
        )}
        {confirmError && returnedIntent && (
          <div className="bf-co__actions" style={{ marginBottom: 16 }}>
            <button type="button" className="bf-co__btn bf-co__btn--ghost" onClick={() => setConfirmationAttempt((value) => value + 1)}>
              Revérifier le paiement
            </button>
          </div>
        )}
        <div className="bf-co__top">
          <Link to={isEarlyAccess ? "/acces-anticipe" : "/pricing"} className="bf-co__back">
            <ArrowLeft size={15} /> {isEarlyAccess ? "Retour à l'offre" : "Retour aux tarifs"}
          </Link>
          <div className="bf-co__chips">
            <span className="bf-co__chip"><Lock size={12} /> Paiement sécurisé</span>
            {isStripeTestMode() ? (
              <span className="bf-co__chip bf-co__chip--test"><span className="bf-co__dot" /> Mode test Stripe</span>
            ) : isStripeConfigured() ? (
              <span className="bf-co__chip"><span className="bf-co__dot" /> Paiement réel</span>
            ) : (
              <span className="bf-co__chip bf-co__chip--test"><span className="bf-co__dot" /> Paiement non configuré</span>
            )}
          </div>
        </div>

        <div className="bf-co__steps" aria-label="Étapes du paiement">
          {[
            { label: "Votre offre", state: step === "review" ? "on" : "done" },
            { label: "Paiement", state: step === "payment" ? "on" : "" },
            { label: isEarlyAccess ? "Remise active" : "Licence active", state: "" },
          ].map((item, index) => (
            <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div className={`bf-co__step bf-co__step--${item.state}`}>
                <span className="bf-co__step-n">{item.state === "done" ? <Check size={14} /> : index + 1}</span>
                <span className="bf-co__step-label">{item.label}</span>
              </div>
              {index < 2 && <span className="bf-co__line" />}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          {step === "review" && !hasPaymentReturn && (
            <m.div
              key="review"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: .22 }}
              className="bf-co__grid"
            >
              <div>
                <div className="bf-co__card">
                  <div className="bf-co__offer">
                    <div className="bf-co__icon"><ProductIcon size={26} /></div>
                    <div>
                      <span className="bf-co__badge">{badge}</span>
                      <h1 className="bf-co__title" style={{ margin: "10px 0 6px" }}>{productName}</h1>
                      <p className="bf-co__subtitle">{desc}</p>
                    </div>
                  </div>

                  <div className="bf-co__price">
                    {euro(amount)}
                    <small>{isPack || isEarlyAccess ? "/ une fois" : "/ mois"}</small>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: "var(--bf-co-muted)" }}>
                    {isPack
                      ? "Accès à vie · Aucun renouvellement"
                      : isEarlyAccess
                        ? "Paiement unique · Aucun renouvellement"
                        : "Sans engagement · Annulable à tout moment"}
                  </p>

                  {features.length > 0 && (
                    <ul className="bf-co__features">
                      {features.map((feature) => (
                        <li key={feature}><Check size={16} strokeWidth={3} /> <span>{feature}</span></li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="bf-co__card">
                  <p className="bf-co__eyebrow">Étape 2 sur 3</p>
                  <h2 className="bf-co__title" style={{ fontSize: 22 }}>Choisissez votre moyen de paiement</h2>
                  <div className="bf-co__methods" style={{ marginTop: 18 }}>
                    {paymentMethods.filter((pm) => !isRecurringPlan || pm.id === "card").map((pm) => {
                      const Icon = pm.icon;
                      const selected = method === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          className={`bf-co__method${selected ? " bf-co__method--on" : ""}${pm.available ? "" : " bf-co__method--off"}`}
                          onClick={() => pm.available && setMethod(pm.id)}
                          aria-pressed={selected}
                          disabled={!pm.available}
                          title={pm.available ? undefined : "Moyen de paiement bientôt disponible"}
                        >
                          <span className="bf-co__method-ico"><Icon size={20} /></span>
                          <span>
                            <span className="bf-co__method-name" style={{ display: "block" }}>{pm.label}</span>
                            <span className="bf-co__method-desc">{pm.desc}</span>
                          </span>
                          {selected && <Check size={17} className="bf-co__method-check" />}
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" className="bf-co__btn bf-co__btn--full" style={{ marginTop: 20 }} onClick={() => setStep("payment")}>
                    Continuer avec {methodLabel} <ArrowRight size={16} />
                  </button>
                  <p className="bf-co__legal"><Lock size={12} /> Transactions traitées de façon sécurisée par Stripe</p>
                </div>
              </div>
              {summary}
            </m.div>
          )}

          {step === "payment" && isRecurringPlan && !hasPaymentReturn && (
            <m.div
              key="subscription-checkout"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: .22 }}
              className="bf-co__grid"
            >
              <div className="bf-co__card">
                <div className="bf-co__offer">
                  <div className="bf-co__icon"><CreditCard size={26} /></div>
                  <div>
                    <p className="bf-co__eyebrow">Étape 2 sur 3</p>
                    <h2 className="bf-co__title" style={{ fontSize: 24 }}>Finalisez votre abonnement</h2>
                    <p className="bf-co__subtitle">Vous serez redirigé vers Stripe. Le montant mensuel est calculé et vérifié côté serveur.</p>
                  </div>
                </div>
                {subscriptionError && <div className="bf-co__notice" role="alert">{subscriptionError}</div>}
                <div className="bf-co__actions">
                  <button type="button" className="bf-co__btn bf-co__btn--ghost" onClick={() => setStep("review")} disabled={subscriptionLoading}>
                    <ArrowLeft size={16} /> Retour
                  </button>
                  <button type="button" className="bf-co__btn bf-co__btn--full" onClick={() => void startSubscriptionCheckout()} disabled={subscriptionLoading}>
                    {subscriptionLoading ? <Loader2 size={16} className="bf-co-spin" /> : <Lock size={16} />}
                    {subscriptionLoading ? "Ouverture de Stripe…" : `Continuer · ${euro(amount)} / mois`}
                  </button>
                </div>
                <p className="bf-co__legal"><Lock size={12} /> Abonnement mensuel sans engagement. Arrêt possible à tout moment.</p>
              </div>
              {summary}
            </m.div>
          )}

          {step === "payment" && method === "crypto" && (
            <m.div
              key="crypto"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: .22 }}
              className="bf-co__grid"
            >
              <div className="bf-co__card">
                <div className="bf-co__offer">
                  <div className="bf-co__icon"><Bitcoin size={26} /></div>
                  <div>
                    <p className="bf-co__eyebrow">Étape 2 sur 3</p>
                    <h2 className="bf-co__title" style={{ fontSize: 24 }}>Crypto-monnaie indisponible</h2>
                    <p className="bf-co__subtitle">Aucun paiement ni activation ne sont acceptés via ce moyen pour l'instant.</p>
                  </div>
                </div>
                <div className="bf-co__notice" role="status">
                  <Info size={15} />
                  <span>Seuls les paiements vérifiés par Stripe délivrent une licence ou la remise d'accès anticipé. Choisissez une carte bancaire ou PayPal.</span>
                </div>
                <div className="bf-co__actions">
                  <button type="button" className="bf-co__btn bf-co__btn--full" onClick={() => setMethod("card")}>
                    <CreditCard size={16} /> Payer par carte bancaire
                  </button>
                </div>
              </div>
              {summary}
            </m.div>
          )}

          {step === "payment" && method !== "crypto" && clientSecret && (
            <m.div
              key="stripe"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: .22 }}
              className="bf-co__grid"
            >
              <div className="bf-co__card">
                <div className="bf-co__offer">
                  <div className="bf-co__icon">{method === "paypal" ? <Wallet size={26} /> : <CreditCard size={26} />}</div>
                  <div>
                    <p className="bf-co__eyebrow">Étape 2 sur 3</p>
                    <h2 className="bf-co__title" style={{ fontSize: 24 }}>
                      Payer par {method === "paypal" ? "PayPal" : "carte bancaire"}
                    </h2>
                    <p className="bf-co__subtitle">Finalisez votre achat en toute sécurité.</p>
                  </div>
                </div>

                <div style={{ marginTop: 22 }}>
                  <Elements stripe={getStripe()} key={clientSecret} options={{ clientSecret }}>
                    <StripePaymentForm
                      amount={paidAmountEur}
                      method={method}
                      buyerId={buyerId}
                      isEarlyAccess={isEarlyAccess}
                      onBack={() => setStep("review")}
                      onProcessing={setProcessing}
                    />
                  </Elements>
                </div>
              </div>
              {summary}
            </m.div>
          )}

          {step === "payment" && method !== "crypto" && !clientSecret && intentError && (
            <div className="bf-co__card" style={{ textAlign: "center", padding: "48px 20px" }} role="alert">
              <Info size={26} style={{ margin: "0 auto 14px", color: "var(--bf-co-violet)" }} />
              <p className="bf-co__subtitle">{intentError}</p>
              <div className="bf-co__actions" style={{ justifyContent: "center" }}>
                <button type="button" className="bf-co__btn bf-co__btn--full" onClick={() => setIntentError(null)}>
                  Réessayer
                </button>
              </div>
            </div>
          )}

          {step === "payment" && method !== "crypto" && !clientSecret && !intentError && amount > 0 && (
            <div className="bf-co__card" style={{ textAlign: "center", padding: "48px 20px" }} role="status">
              <Loader2 size={28} className="bf-co-spin" style={{ margin: "0 auto 14px", color: "var(--bf-co-violet)" }} />
              <p className="bf-co__subtitle">Préparation du formulaire de paiement…</p>
            </div>
          )}
        </AnimatePresence>
      </div>
      {isEarlyAccess ? <EarlyAccessFooter /> : <CheckoutFooter />}
    </div>
  );
}
