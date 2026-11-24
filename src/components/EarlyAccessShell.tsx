/**
 * Habillage dédié au parcours « accès anticipé ».
 *
 * Aucun lien vers le reste du site : ni navigation principale, ni pied de page
 * générique. Le seul moyen d'en sortir est le bouton explicite « Quitter
 * l'offre », qui efface le marqueur de parcours avant de naviguer.
 */
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { exitEarlyAccessFocus } from "../lib/earlyAccess";
import { isMockMode } from "../lib/edge";

export function EarlyAccessTopbar() {
  const navigate = useNavigate();

  const leave = () => {
    exitEarlyAccessFocus();
    navigate("/");
  };

  return (
    <header className="border-b border-foreground/10 bg-background/80 backdrop-blur">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-foreground font-grotesk font-bold text-background"
            aria-hidden="true"
          >
            b
          </span>
          <span className="font-grotesk font-semibold">BizFactory</span>
          <span className="ml-1 rounded-full border border-foreground/15 px-2.5 py-1 text-xs text-foreground/70">
            Offre d'accès anticipé
          </span>
        </div>
        <button
          type="button"
          onClick={leave}
          className="inline-flex items-center gap-2 rounded-lg border border-foreground/15 px-3 py-2 text-xs text-foreground/70 transition-colors hover:bg-foreground/5"
        >
          Quitter l'offre
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

export function EarlyAccessFooter() {
  return (
    <footer className="border-t border-foreground/10">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-8 text-xs text-foreground/70 sm:flex-row sm:items-center sm:justify-between">
        <span>© 2026 BizFactory. Tous droits réservés.</span>
        {isMockMode() && <span>Paiement simulé en mode test.</span>}
      </div>
    </footer>
  );
}

export function EarlyAccessShell({ children }: { children: ReactNode }) {
  return (
    <div className="bf-ea min-h-screen bg-background text-foreground">
      <EarlyAccessTopbar />
      <main className="mx-auto w-full max-w-5xl px-4 pb-14 pt-6 sm:pb-20 sm:pt-12">{children}</main>
      <EarlyAccessFooter />
    </div>
  );
}
