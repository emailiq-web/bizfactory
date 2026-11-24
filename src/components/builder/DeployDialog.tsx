import { Check, ExternalLink, Loader2, Rocket, XCircle } from "lucide-react";
import type { DeployStatus } from "../../types/builder";

export function DeployDialog({ status, url, error, onDeploy, onClose }: {
  status: DeployStatus;
  url?: string | null;
  error?: string | null;
  onDeploy: () => void;
  onClose: () => void;
}) {
  if (status === "idle") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
        <div className="bg-[#0a0a0a] border border-foreground/10 rounded-2xl p-6 max-w-sm w-full mx-4">
          <div className="text-center">
            <Rocket className="w-10 h-10 text-sky-400 mx-auto mb-3" />
            <h3 className="font-semibold text-lg mb-2">Deploy to Vercel</h3>
            <p className="text-sm text-foreground/50 mb-6">
              Votre projet sera déployé. Le lien n'apparaîtra qu'après confirmation du statut Vercel.
            </p>
            <div className="flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 py-2 rounded-lg border border-foreground/10 text-sm hover:bg-foreground/5 transition"
              >
                Annuler
              </button>
              <button
                onClick={onDeploy}
                className="flex-1 py-2 rounded-lg bg-sky-500 hover:bg-sky-600 text-sm font-medium transition"
              >
                Déployer
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (status === "deploying") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
        <div className="bg-[#0a0a0a] border border-foreground/10 rounded-2xl p-6 max-w-sm w-full mx-4 text-center">
          <Loader2 className="w-10 h-10 animate-spin text-sky-400 mx-auto mb-3" />
          <h3 className="font-semibold mb-2">Déploiement en cours...</h3>
          <p className="text-sm text-foreground/50">
            En attente du statut Vercel « ready ». Le lien sera affiché uniquement après vérification.
          </p>
        </div>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
        <div className="bg-[#0a0a0a] border border-foreground/10 rounded-2xl p-6 max-w-sm w-full mx-4 text-center">
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center mx-auto mb-3">
            <Check className="w-6 h-6 text-emerald-400" />
          </div>
          <h3 className="font-semibold text-lg mb-2">Déployé ✅</h3>
          <p className="text-sm text-foreground/50 mb-4">Vercel a confirmé que le déploiement est en ligne.</p>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-400 hover:bg-emerald-500/20 transition mb-4 break-all"
            >
              <ExternalLink className="w-4 h-4 shrink-0" /> {url}
            </a>
          )}
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-sm font-medium transition"
          >
            Terminé
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-[#0a0a0a] border border-foreground/10 rounded-2xl p-6 max-w-sm w-full mx-4 text-center">
        <XCircle className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <h3 className="font-semibold text-lg mb-2">Échec du déploiement</h3>
        <p className="text-sm text-foreground/50 mb-2">
          Le déploiement n'a pas été confirmé. Aucun lien public n'est affiché.
        </p>
        {error && <p role="alert" className="text-xs text-red-400 mb-6 break-words">{error}</p>}
        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-600 text-sm font-medium transition"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}
