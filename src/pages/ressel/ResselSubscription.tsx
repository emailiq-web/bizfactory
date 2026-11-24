import { useNavigate } from "react-router-dom";
import { Crown, Check, Sparkles, Zap } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { useResselSubscriptionPlans } from "../../lib/queries";
import { useAuth } from "../../context/AuthContext";

export default function ResselSubscription() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: plans = [] } = useResselSubscriptionPlans();
  const currentSub = user?.subscription;
  const hasRessel = currentSub?.plan === "ressel" || user?.role === "admin";
  const elite = plans[0] || { name: "Ressel Elite", price: 29.99, period: "/mois", features: [] };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Abonnement Ressel</h1>
        <p className="text-foreground/60 text-sm mt-1">Gérez votre abonnement Ressel Elite</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {hasRessel ? (
          <GlassCard className="p-5">
            <h2 className="font-grotesk font-semibold text-foreground mb-4">Votre abonnement</h2>
            <div className="p-4 rounded-xl bg-emerald-500/[0.04] border border-emerald-500/15 mb-4">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-foreground" />
                </div>
                <div>
                  <p className="text-lg font-bold text-foreground">{currentSub?.plan || "Ressel Elite"}</p>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{currentSub?.status || "actif"}</span>
                </div>
              </div>
              <p className="text-xs text-foreground/50">Prochaine facturation: {currentSub?.current_period_end || "N/A"}</p>
            </div>
          </GlassCard>
        ) : (
          <GlassCard className="p-8 flex items-center justify-center">
            <div className="text-center">
              <Crown className="w-12 h-12 text-foreground/20 mx-auto mb-3" />
              <p className="text-sm text-foreground/60">Vous n'avez pas encore</p>
              <p className="text-sm font-medium text-foreground">d'abonnement Ressel actif</p>
            </div>
          </GlassCard>
        )}

        <GlassCard className="p-5 border-emerald-500/20">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
              <Zap className="w-5 h-5 text-foreground" />
            </div>
            <div>
              <p className="font-grotesk font-semibold text-foreground text-lg">{elite.name}</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">TOUT INCLUS</span>
            </div>
          </div>
          <p className="text-3xl font-bold text-foreground mt-2">${elite.price}<span className="text-sm font-normal text-foreground/60">{elite.period}</span></p>
          <ul className="space-y-1.5 mt-4 mb-5">
            {elite.features.map((f: string) => (
              <li key={f} className="flex items-center gap-1.5 text-xs text-foreground/50"><Check className="w-3 h-3 text-emerald-400 shrink-0" /> {f}</li>
            ))}
          </ul>
          {!hasRessel && (
            <button onClick={() => navigate("/ressel/checkout")} className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-sm font-medium flex items-center justify-center gap-2 hover:opacity-90 transition">
              <Sparkles className="w-4 h-4" /> S'abonner à Ressel Elite
            </button>
          )}
        </GlassCard>
      </div>
    </div>
  );
}
