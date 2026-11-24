import { useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { useTranslation } from "../../lib/i18n";
import { m } from "framer-motion";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Copy, CheckCircle2, Clock, ShieldAlert, Key, AlertTriangle } from "lucide-react";

export default function MesLicences() {
  const { user } = useAuth();
  useTranslation();
  const [copied, setCopied] = useState(false);

  const hasLicense = Boolean(user?.license_active && user?.license_key);
  const [license, setLicense] = useState<{
    plan_label: string | null;
    is_lifetime: boolean | null;
    activated_at: string | null;
    expires_at: string | null;
    status: string | null;
  } | null>(null);

  // Le profil ne porte que la clé active : le plan, le caractère lifetime et
  // les dates viennent de la table license_keys, source de vérité serveur.
  useEffect(() => {
    if (!user?.license_key) {
      setLicense(null);
      return;
    }
    let cancelled = false;
    supabase
      .from("license_keys")
      .select("plan_label,is_lifetime,activated_at,expires_at,status")
      .eq("key", user.license_key)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setLicense(data ?? null);
      });
    return () => { cancelled = true; };
  }, [user?.license_key]);

  const isLifetime = Boolean(license?.is_lifetime);
  const planLabel = license?.plan_label ?? (isLifetime ? "Lifetime" : "Abonnement");
  const expiresAt = license?.expires_at ? new Date(license.expires_at) : null;
  const daysLeft = expiresAt ? Math.ceil((expiresAt.getTime() - Date.now()) / 86_400_000) : null;
  const expiringSoon = daysLeft !== null && daysLeft >= 0 && daysLeft <= 30;
  const activatedAt = license?.activated_at
    ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(new Date(license.activated_at))
    : "—";

  const copyKey = () => {
    if (!user?.license_key) return;
    navigator.clipboard.writeText(user.license_key);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6 p-4">
      <div className="flex items-center justify-between">
        <h1 className="font-grotesk font-bold text-foreground text-xl">Mes licences</h1>
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center">
            {hasLicense ? (
              <div className="w-8 h-8 rounded-full bg-green-500/10 border border-green-500/20 flex items-center justify-center">
                <Key className="w-5 h-5 text-green-400" />
              </div>
            ) : (
              <div className="w-8 h-8 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
              </div>
            )}
          </div>
          <div>
            <h2 className="font-bold text-foreground">
              {hasLicense ? "Licence active" : "Aucune licence active"}
            </h2>
            <p className="text-sm text-foreground/60">
              {hasLicense ? "Votre licence BizFactory est active et vous donne accès à toutes les fonctionnalités." : "Vous n'avez actuellement aucune licence active. Activez une clé pour débloquer BizFactory."}
            </p>
          </div>
        </div>

        {hasLicense && (
          <>
            {expiringSoon && (
              <div className="mt-4 p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center gap-3">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="text-sm text-amber-300">Votre licence expire dans {daysLeft} jour{daysLeft === 1 ? "" : "s"}. Renouvelez-la pour continuer d'utiliser BizFactory.</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
              <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
                <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Clé de licence</p>
                <div className="flex items-center gap-2">
                  <code className="font-mono text-purple-300 text-sm truncate">{user?.license_key}</code>
                  <Button size="sm" onClick={copyKey} className="px-2 py-1">
                    {copied ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>
              <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
                <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Statut</p>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-green-500/10 text-green-400 text-xs border border-green-500/20">
                  <CheckCircle2 className="w-3 h-3" /> Actif
                </span>
              </div>
              <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
                <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Plan</p>
                <p className="text-sm font-semibold text-foreground">{planLabel}</p>
              </div>
            </div>

            <div className="mt-6 pt-6 border-t border-[#ffffff10]">
              <p className="text-xs text-foreground/50 mb-3">Informations</p>
              <div className="space-y-2 text-sm text-foreground/70">
                <div className="flex justify-between">
                  <span>Date d'activation</span>
                  <span><Clock className="w-3.5 h-3.5 inline mr-2 text-foreground/50" /> {activatedAt}</span>
                </div>
                <div className="flex justify-between">
                  <span>Type</span>
                  <span>{isLifetime ? "Licence lifetime" : "Licence standard"}</span>
                </div>
                <div className="flex justify-between">
                  <span>Accès</span>
                  <span>Toutes les fonctionnalités BizFactory</span>
                </div>
              </div>
            </div>
          </>
        )}

        {!hasLicense && (
          <div className="text-center py-8">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto mb-4">
              <Key className="w-8 h-8 text-amber-400" />
            </div>
            <h3 className="font-bold text-foreground mb-2">Aucune licence active</h3>
            <p className="text-foreground/60 text-sm mb-6 max-w-md mx-auto">
              Pour accéder à toutes les fonctionnalités de BizFactory, vous devez activer une clé de licence.
            </p>
            <Button
              asChild
              className="bg-gradient-to-br from-[#a56afc] to-[#6a2de0] text-white hover:shadow-[0_12px_40px_#8e4df58c]"
            >
              <a href="/license-activation">Activer une licence</a>
            </Button>
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
