import { Crown } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { useAuth } from "../../context/AuthContext";
import { canAccessRessel } from "../../lib/resselAccess";

export default function ResselSubscription() {
  const { user } = useAuth();
  const subscription = user?.subscription?.plan === "ressel" ? user.subscription : null;
  return (
    <div className="space-y-6">
      <h1 className="font-grotesk text-2xl font-bold">Accès Ressel</h1>
      <div className="grid gap-6 lg:grid-cols-2">
        <GlassCard className="p-5 space-y-2">
          <Crown className="h-6 w-6 text-emerald-500" aria-hidden="true" />
          <h2 className="font-grotesk font-semibold">Votre accès</h2>
          <p>{canAccessRessel(user) ? "Votre compte a accès au tableau de bord Ressel." : "Votre compte n’a pas accès au tableau de bord Ressel."}</p>
          {subscription?.current_period_end && (
            <p className="text-sm text-foreground/70">
              Échéance de la période en cours · {new Date(subscription.current_period_end).toLocaleDateString("fr-FR")}
            </p>
          )}
        </GlassCard>
        <GlassCard className="p-5 space-y-2">
          <h2 className="font-grotesk font-semibold">Ressel Elite</h2>
          <p className="text-sm text-foreground/70">Les nouvelles souscriptions sont actuellement fermées.</p>
        </GlassCard>
      </div>
    </div>
  );
}
