import { ExternalLink, Link2Off, PlugZap } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { PLATFORM_CONFIGS } from "../../lib/platforms/types";
import { cn } from "../../lib/utils";

const platformStyles: Record<string, string> = {
  amazon: "text-amber-400",
  ebay: "text-red-400",
  vinted: "text-emerald-400",
  leboncoin: "text-orange-400",
};

export default function ResselPlatformsConnect() {
  const platforms = Object.values(PLATFORM_CONFIGS);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Plateformes de vente</h1>
        <p className="text-foreground/60 text-sm mt-1">État des intégrations disponibles dans BizFactory</p>
      </div>

      <GlassCard className="p-5 border-amber-500/20 bg-amber-500/[0.04]">
        <div className="flex items-start gap-3">
          <PlugZap className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-foreground">Aucune connexion de plateforme n’est active</p>
            <p className="text-xs text-foreground/60 mt-1">
              L’authentification et la synchronisation automatiques ne sont pas encore configurées. Cette page n’affiche donc ni ventes, ni quotas, ni comptes comme connectés.
            </p>
          </div>
        </div>
      </GlassCard>

      <div className="grid lg:grid-cols-2 gap-3">
        {platforms.map((platform) => (
          <GlassCard key={platform.id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className={cn("w-11 h-11 rounded-xl bg-foreground/5 border border-foreground/10 flex items-center justify-center", platformStyles[platform.id])}>
                  <span className="text-lg font-bold" aria-hidden="true">{platform.name.slice(0, 1)}</span>
                </div>
                <div>
                  <h2 className="text-sm font-semibold text-foreground">{platform.name}</h2>
                  <p className="text-xs text-foreground/50 mt-0.5">{platform.authType === "oauth" ? "OAuth requis" : "Connecteur spécifique requis"}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-foreground/5 px-2 py-1 text-[10px] text-foreground/50">
                <Link2Off className="w-3 h-3" /> Non configurée
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-foreground/10 pt-3">
              <p className="text-xs text-foreground/50">Synchronisation indisponible</p>
              {platform.hasOfficialApi ? (
                <a href={platform.docsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300">
                  Documentation API <ExternalLink className="w-3 h-3" />
                </a>
              ) : (
                <span className="text-xs text-foreground/40">Intégration à développer</span>
              )}
            </div>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
