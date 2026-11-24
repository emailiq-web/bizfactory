import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { User, CreditCard, Bell, Save, Check, Crown, Globe, Loader2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Badge } from "../../components/ui/badge";
import { useToast } from "../../components/Toast";
import { useCurrentUser } from "../../lib/queries";
import { cn, formatPrice } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";
import { hasEarlyAccess, planPriceFor } from "../../lib/earlyAccess";
import { SUBSCRIPTION_PLANS } from "../../lib/plans";
import { useAuth } from "../../context/AuthContext";
import { LanguageSwitcher } from "../../components/LanguageSwitcher";

type NotificationPrefs = { orders: boolean; ai: boolean; marketing: boolean };

const DEFAULT_NOTIFS: NotificationPrefs = { orders: true, ai: true, marketing: false };

export default function Settings() {
  const navigate = useNavigate();
  const { data: user } = useCurrentUser();
  const { supabase } = useAuth();
  const { toast } = useToast();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("profile");
  const [name, setName] = useState(user?.name || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [saved, setSaved] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [notifications, setNotifications] = useState<NotificationPrefs>(() => {
    try { return JSON.parse(localStorage.getItem("bf_notif_prefs") || "null") || DEFAULT_NOTIFS; }
    catch { return DEFAULT_NOTIFS; }
  });

  useEffect(() => {
    if (user?.name) setName(user.name);
  }, [user?.name]);

  const handleSave = async () => {
    if (!user?.id) {
      toast("error", "Profil non chargé", "Réessayez une fois la session initialisée.");
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      toast("error", "Nom requis");
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase.from("profiles").update({ name: trimmed }).eq("id", user.id);
    if (error) {
      toast("error", "Profil non enregistré", error.message);
      setSavingProfile(false);
      return;
    }
    // Déclenche le rafraîchissement du contexte auth sans réécrire le rôle.
    const { error: metaError } = await supabase.auth.updateUser({ data: { name: trimmed } });
    if (metaError) {
      toast("error", "Profil enregistré, rafraîchissement impossible", metaError.message);
    } else {
      toast("success", "Profil enregistré");
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    }
    setSavingProfile(false);
  };

  const toggleNotif = (key: keyof NotificationPrefs) => {
    setPrefsSaved(false);
    setNotifications((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSavePrefs = () => {
    localStorage.setItem("bf_notif_prefs", JSON.stringify(notifications));
    setPrefsSaved(true);
    setTimeout(() => setPrefsSaved(false), 2000);
  };

  const earlyAccessActive = hasEarlyAccess(user?.id);
  const tabs = [
    { id: "profile", labelKey: "settings.profile", icon: User },
    { id: "billing", labelKey: "settings.billing", icon: CreditCard },
    { id: "notifications", labelKey: "settings.notifications", icon: Bell },
    { id: "language", labelKey: "settings.language", icon: Globe },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-grotesk text-2xl font-bold">Paramètres</h1>
        <p className="text-foreground/50 text-sm mt-1">Gérez votre compte et vos préférences.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1">
          <GlassCard className="p-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-all",
                    activeTab === tab.id
                      ? "bg-purple-500/10 border border-purple-500/30 text-purple-300"
                      : "text-foreground/50 hover:text-foreground hover:bg-foreground/5"
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {t(tab.labelKey)}
                </button>
              );
            })}
          </GlassCard>
        </div>

        <div className="lg:col-span-3 space-y-6">
          {activeTab === "profile" && (
            <GlassCard className="p-6">
              <div className="flex items-center gap-4 mb-6 pb-6 border-b border-foreground/5">
                <div className="w-16 h-16 rounded-full gradient-primary flex items-center justify-center text-2xl font-bold">
                  {user?.name?.charAt(0) || "U"}
                </div>
                <div>
                  <h3 className="font-grotesk font-semibold text-lg">{user?.name}</h3>
                  <p className="text-sm text-foreground/50">{user?.email}</p>
                  <Badge variant="outline" className="mt-1 text-[10px]">{user?.role}</Badge>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-lg">
                <div>
                  <label htmlFor="settings-full-name" className="text-xs text-foreground/70 block mb-1">Nom complet</label>
                  <Input id="settings-full-name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="settings-email" className="text-xs text-foreground/70 block mb-1">E-mail</label>
                  <Input id="settings-email" value={user?.email || ""} disabled />
                </div>
              </div>
              <div className="mt-6">
                <Button onClick={() => void handleSave()} className="gap-2" disabled={savingProfile}>
                  {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saved ? "Enregistré" : "Enregistrer le profil"}
                </Button>
              </div>
            </GlassCard>
          )}

          {activeTab === "billing" && (
            <>
              {earlyAccessActive && (
                <p className="text-xs text-purple-300">Remise early access appliquée : -60 % sur les abonnements mensuels éligibles.</p>
              )}
              {user?.subscription && (
                <GlassCard className="p-6">
                  <h3 className="font-grotesk font-semibold mb-4">Forfait actuel</h3>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Crown className="w-5 h-5 text-amber-400" />
                        <span className="font-grotesk text-lg font-semibold capitalize">{user.subscription.plan}</span>
                      </div>
                      <p className="text-sm text-foreground/50 mt-1">
                        {user.subscription.stores_count}/{user.subscription.stores_limit} boutiques • {user.subscription.ai_credits_used}/{user.subscription.ai_credits_limit} crédits IA
                      </p>
                    </div>
                    <Badge variant="success">{user.subscription.status}</Badge>
                  </div>
                  <div className="h-2 rounded-full bg-foreground/5 overflow-hidden mb-1">
                    <div className="h-full gradient-primary rounded-full" style={{ width: `${(user.subscription.ai_credits_used / user.subscription.ai_credits_limit) * 100}%` }} />
                  </div>
                </GlassCard>
              )}

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {SUBSCRIPTION_PLANS.map((plan) => {
                  const isCurrent = user?.subscription?.plan === plan.id;
                  const Wrapper = plan.id === "free" ? "div" : GlassCard;
                  const price = planPriceFor(plan.monthly, plan.yearly, false, earlyAccessActive);
                  return (
                    <Wrapper key={plan.id} className={cn(
                      plan.id === "free" ? "rounded-xl border border-foreground/10 bg-foreground/10 p-5" : "p-5",
                      plan.badge && "border-purple-500/30 glow-primary"
                    )}>
                      {plan.badge && <Badge className="mb-3">{plan.badge}</Badge>}
                      <h3 className="font-grotesk font-semibold text-lg">{plan.name}</h3>
                      <div className="text-2xl font-bold mt-2">{formatPrice(price)}<span className="text-sm text-foreground/60 font-normal">/mois</span></div>
                      <ul className="space-y-2 my-4">
                        {plan.features.map((f) => (
                          <li key={f} className="flex items-center gap-2 text-sm text-foreground/60">
                            <Check className="w-3.5 h-3.5 text-purple-400 shrink-0" /> {f}
                          </li>
                        ))}
                      </ul>
                      <Button className="w-full" variant={isCurrent ? "outline" : "default"} disabled={isCurrent} onClick={() => navigate("/pricing")}>
                        {isCurrent ? "Forfait actuel" : "Voir les offres"}
                      </Button>
                    </Wrapper>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === "notifications" && (
            <GlassCard className="p-6">
              <h3 className="font-grotesk font-semibold mb-2">Préférences de notification</h3>
              <p className="text-xs text-foreground/50 mb-6">
                Ces réglages sont enregistrés uniquement dans ce navigateur et ne déclenchent aucun envoi d'e-mail.
              </p>
              <div className="space-y-4 max-w-md">
                {[
                  { key: "orders" as const, label: "Notifications de commande", desc: "Être informé des changements de statut" },
                  { key: "ai" as const, label: "Générations IA", desc: "Être informé de la fin d'une génération" },
                  { key: "marketing" as const, label: "E-mails marketing", desc: "Conseils et nouveautés produit" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between glass rounded-xl p-4">
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-foreground/50">{item.desc}</p>
                    </div>
                    <button
                      onClick={() => toggleNotif(item.key)}
                      aria-pressed={notifications[item.key]}
                      className={cn(
                        "relative w-11 h-6 rounded-full transition-colors",
                        notifications[item.key] ? "bg-purple-500" : "bg-foreground/10"
                      )}
                    >
                      <div
                        className={cn(
                          "absolute top-0.5 w-5 h-5 rounded-full bg-foreground shadow transition-all",
                          notifications[item.key] ? "right-0.5" : "left-0.5"
                        )}
                      />
                    </button>
                  </div>
                ))}
                <div className="pt-4">
                  <Button onClick={handleSavePrefs} className="gap-2">
                    <Save className="w-4 h-4" /> {prefsSaved ? "Enregistré sur cet appareil" : "Enregistrer sur cet appareil"}
                  </Button>
                </div>
              </div>
            </GlassCard>
          )}

          {activeTab === "language" && (
            <GlassCard className="p-6">
              <h3 className="font-grotesk font-semibold mb-6">{t("settings.language")}</h3>
              <p className="text-sm text-foreground/50 mb-6">Choisissez la langue de l'interface du tableau de bord.</p>
              <LanguageSwitcher />
            </GlassCard>
          )}
        </div>
      </div>
    </div>
  );
}
