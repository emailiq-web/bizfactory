import { useState } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ShoppingBag, ArrowRight, LogOut, Package, Crown, Calendar, ExternalLink, Key, MessageSquare, HelpCircle } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { GlassCard } from "../components/GlassCard";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { useCurrentUser, usePurchases, useMyTickets } from "../lib/queries";
import { cn, formatPrice } from "../lib/utils";
import { useTranslation } from "../lib/i18n";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  const { data: purchases = [] } = usePurchases(user?.id);
  const { data: myTickets = [] } = useMyTickets();
  const [activeTab, setActiveTab] = useState("orders");

  const { signOut } = useAuth();

  const handleLogout = () => {
    signOut();
    navigate("/");
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-20 px-4 max-w-6xl mx-auto">
        {/* Header */}
        <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full gradient-primary flex items-center justify-center text-2xl font-bold">
                {user.name?.charAt(0) || "U"}
              </div>
              <div>
                <h1 className="font-grotesk text-2xl font-bold">{user.name}</h1>
                <p className="text-foreground/50 text-sm">{user.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant={user.license_active ? "success" : "secondary"}>
                    {user.license_active ? t("profile.license_active") : t("profile.license_inactive")}
                  </Badge>
                  <Badge variant="outline">{user.role}</Badge>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button onClick={() => navigate("/dashboard")} className="gap-2">
                <ExternalLink className="w-4 h-4" /> {t("profile.dashboard")}
              </Button>
              <Button variant="destructive" onClick={handleLogout} className="gap-2">
                <LogOut className="w-4 h-4" /> {t("profile.logout")}
              </Button>
            </div>
          </div>
        </m.div>

        {/* Tabs */}
        <div className="flex gap-1 rounded-xl bg-foreground/5 p-1 mb-8 max-w-md">
          {[
            { id: "orders", label: t("profile.my_purchases"), icon: ShoppingBag },
            { id: "subscription", label: t("profile.subscription"), icon: Crown },
            { id: "tickets", label: "Mes tickets", icon: MessageSquare },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all",
                activeTab === tab.id ? "gradient-primary text-foreground" : "text-foreground/50 hover:text-foreground"
              )}
            >
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>

        {/* Tab: Orders */}
        {activeTab === "orders" && (
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <GlassCard className="p-6">
              <h2 className="font-grotesk text-lg font-semibold mb-4">{t("profile.purchase_history")}</h2>
              {purchases.length === 0 ? (
                <div className="text-center py-10">
                  <ShoppingBag className="w-10 h-10 mx-auto mb-3 text-foreground/20" />
                  <p className="text-sm text-foreground/50 mb-3">{t("profile.no_purchases")}</p>
                  <Button onClick={() => navigate("/pricing")} variant="outline" className="gap-2">
                    {t("profile.view_offers")} <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {purchases.map((p) => (
                    <div key={p.id} className="glass rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "w-10 h-10 rounded-lg flex items-center justify-center",
                            p.type === "pack" ? "bg-blue-500/10 border border-blue-500/20" : "bg-amber-500/10 border border-amber-500/20"
                          )}>
                            {p.type === "pack" ? <Package className="w-5 h-5 text-blue-400" /> : <Crown className="w-5 h-5 text-amber-400" />}
                          </div>
                          <div>
                            <p className="text-sm font-medium">{p.item_name}</p>
                            <p className="text-xs text-foreground/60">{new Date(p.date).toLocaleDateString("fr-FR")}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold">{formatPrice(p.amount)}</p>
                          <Badge variant={p.status === "completed" ? "success" : "warning"} className="text-[10px]">
                            {p.status === "completed" ? t("profile.completed") : t("profile.pending")}
                          </Badge>
                        </div>
                      </div>
                      {p.license_key && (
                        <div className="flex items-center gap-2 glass rounded-lg px-3 py-2 border border-sky-500/10">
                          <Key className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <code className="text-xs font-mono text-sky-300 truncate flex-1">****-****-****-{p.license_key.slice(-4)}</code>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </m.div>
        )}

        {/* Tab: Subscription */}
        {activeTab === "subscription" && (
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <GlassCard className="p-6">
              <h2 className="font-grotesk text-lg font-semibold mb-4">{t("profile.my_subscription")}</h2>
              {user.subscription ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between glass rounded-xl p-4">
                    <div className="flex items-center gap-3">
                      <Crown className={cn(
                        "w-8 h-8",
                        user.subscription.plan === "enterprise" || user.subscription.plan === "admin" ? "text-amber-400" : user.subscription.plan === "pro" ? "text-sky-400" : "text-foreground/50"
                      )} />
                      <div>
                        <p className="font-grotesk font-semibold text-lg capitalize">{user.subscription.plan}</p>
                        <p className="text-xs text-foreground/60">{t("profile.active_subscription")}</p>
                      </div>
                    </div>
                    <Badge variant="success">{user.subscription.status}</Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="glass rounded-xl p-4">
                      <p className="text-xs text-foreground/60">{t("profile.stores")}</p>
                      <p className="text-lg font-bold">{user.subscription.stores_count}/{user.subscription.stores_limit}</p>
                    </div>
                    <div className="glass rounded-xl p-4">
                      <p className="text-xs text-foreground/60">{t("profile.ai_credits")}</p>
                      <p className="text-lg font-bold">{user.subscription.ai_credits_used}/{user.subscription.ai_credits_limit}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-foreground/60">
                    <Calendar className="w-3 h-3" />
                    {t("profile.next_billing")} : {new Date(user.subscription.current_period_end).toLocaleDateString("fr-FR")}
                  </div>
                </div>
              ) : (
                <div className="text-center py-10">
                  <Crown className="w-10 h-10 mx-auto mb-3 text-foreground/20" />
                  <p className="text-sm text-foreground/50 mb-3">{t("profile.no_subscription")}</p>
                  <Button onClick={() => navigate("/pricing")} variant="outline" className="gap-2">
                    {t("profile.view_subscriptions")} <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </GlassCard>
          </m.div>
        )}

        {/* Tab: Tickets */}
        {activeTab === "tickets" && (
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-grotesk text-lg font-semibold">Mes tickets</h2>
                <Button size="sm" variant="outline" onClick={() => navigate("/contact")}>
                  <HelpCircle className="w-4 h-4 mr-1" /> Nouvelle demande
                </Button>
              </div>
              {myTickets.length === 0 ? (
                <div className="text-center py-10">
                  <MessageSquare className="w-10 h-10 mx-auto mb-3 text-foreground/20" />
                  <p className="text-sm text-foreground/50 mb-3">Aucun ticket pour le moment</p>
                  <Button onClick={() => navigate("/contact")} variant="outline" className="gap-2">
                    <HelpCircle className="w-4 h-4" /> Contacter le support
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {myTickets.map((t) => (
                    <div key={t.id} className="glass rounded-xl p-4">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-foreground">{t.subject}</span>
                            <Badge className={cn("text-[10px]", t.status === "open" ? "bg-green-500/10 text-green-400" : t.status === "in_progress" ? "bg-blue-500/10 text-blue-400" : "bg-foreground/5 text-foreground/50")}>
                              {t.status === "open" ? "Ouvert" : t.status === "in_progress" ? "En cours" : "Fermé"}
                            </Badge>
                          </div>
                          <p className="text-xs text-foreground/60 mt-1">{new Date(t.created_at).toLocaleDateString("fr-FR")}</p>
                        </div>
                        <Badge className={cn("text-[10px]", t.priority === "high" ? "bg-red-500/10 text-red-400" : t.priority === "medium" ? "bg-amber-500/10 text-amber-400" : "bg-foreground/5 text-foreground/50")}>
                          {t.priority === "high" ? "Urgent" : t.priority === "medium" ? "Moyen" : "Faible"}
                        </Badge>
                      </div>
                      <p className="text-sm text-foreground/70 mb-3 line-clamp-2">{t.message}</p>
                      {t.replies.length > 0 && (
                        <div className="border-t border-foreground/10 pt-3 mt-2">
                          <p className="text-xs text-sky-400 font-medium mb-2">
                            {t.replies.filter((r: { author: string }) => r.author === "admin").length} réponse(s) du support
                          </p>
                          <div className="space-y-2">
                            {t.replies.slice(-2).map((r: { id: string; message: string }) => (
                              <div key={r.id} className="text-sm">
                                <span className="text-xs font-medium text-sky-400">Support</span>
                                <p className="text-foreground/60">{r.message}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </GlassCard>
          </m.div>
        )}
      </div>
      <Footer />
    </div>
  );
}
