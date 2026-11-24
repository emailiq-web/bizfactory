import { useState } from "react";
import { m } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft, ChevronDown, DollarSign, TrendingUp, HelpCircle, FlaskConical,
  AlertTriangle, RefreshCw,
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Skeleton } from "../../components/Skeleton";
import { cn } from "../../lib/utils";
import { useResselSalesMargin } from "../../lib/queries";
import { filterMarginRows, isMarginDrilldown, type MarginDrilldown } from "../../lib/resselSales";

const eur = (n: number | null | undefined) =>
  n == null ? "à renseigner" : new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(n);

const dateLabel = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("fr-FR");
};

/**
 * Détail des ventes composant un montant du dashboard. Chaque carte du haut
 * est un bouton : cliquer « Gain net » affiche exactement les ventes dont la
 * somme donne ce gain. Les simulations (mode test) restent consultables dans
 * leur propre onglet mais ne comptent dans aucun total.
 */
export default function ResselMargins() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const view = isMarginDrilldown(params.get("view"));
  const [expanded, setExpanded] = useState<string | null>(null);
  const { data, isLoading, isError, refetch } = useResselSalesMargin();

  const totals = data?.totals;
  const rows = data ? filterMarginRows(data.rows, view) : [];

  const cards: { key: MarginDrilldown; label: string; value: string; icon: typeof DollarSign; tone: string }[] = [
    { key: "revenue", label: "Ventes encaissées", value: eur(totals?.revenue ?? 0), icon: DollarSign, tone: "text-emerald-400" },
    { key: "net", label: "Gain net", value: totals && totals.ordersCount > 0 ? eur(totals.net) : "—", icon: TrendingUp, tone: "text-blue-400" },
    { key: "missing", label: "Sans coût renseigné", value: totals ? String(totals.missingCount) : "—", icon: HelpCircle, tone: "text-amber-400" },
    { key: "test", label: "Simulations (test)", value: data ? String(filterMarginRows(data.rows, "test").length) : "—", icon: FlaskConical, tone: "text-foreground/60" },
  ];

  const selectView = (next: MarginDrilldown) => {
    setParams(next === "all" ? {} : { view: next });
    setExpanded(null);
  };

  return (
    <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="sm" onClick={() => navigate("/ressel")} aria-label="Retour au tableau de bord" className="mt-0.5 shrink-0">
          <ArrowLeft className="w-4 h-4" />
        </Button>
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Détail des ventes</h1>
          <p className="text-foreground/60 text-sm mt-1">
            Chaque montant se décompose en ventes réelles. Les données viennent de vos commandes payées, jamais d'un chiffre inventé.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => {
          const Icon = card.icon;
          const active = view === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => selectView(card.key)}
              aria-pressed={active}
              className={cn(
                "p-4 rounded-2xl text-left border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60",
                active ? "border-emerald-500/40 bg-emerald-500/[0.07]" : "border-foreground/[0.06] bg-foreground/[0.03] hover:bg-foreground/[0.06]",
              )}
            >
              <Icon className={cn("w-4 h-4 mb-2", card.tone)} />
              <p className="text-lg font-bold text-foreground break-words">{card.value}</p>
              <p className="text-[11px] text-foreground/60 mt-0.5">{card.label}</p>
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-foreground/50 leading-relaxed">
        Les frais de port et de paiement non renseignés sont signalés « estimation » et ne sont jamais présentés comme réels.
        Les commandes de test sont affichées dans leur propre onglet et exclues du chiffre d'affaires et du gain net.
      </p>

      <GlassCard className="p-5">
        <h2 className="font-grotesk font-semibold text-foreground mb-4">
          {view === "test" ? "Commandes de test (simulations)" : view === "missing" ? "Ventes sans coût d'achat" : view === "net" ? "Ventes au gain connu" : "Ventes encaissées"}
        </h2>

        {isLoading ? (
          <div className="space-y-2">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
        ) : isError ? (
          <div className="text-center py-8 space-y-3">
            <AlertTriangle className="w-6 h-6 text-amber-400 mx-auto" />
            <p className="text-sm text-foreground/70">Impossible de charger vos ventes.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-3 h-3 mr-1" /> Réessayer
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-foreground/50 text-center py-8">
            {view === "test"
              ? "Aucune commande de test."
              : view === "missing"
                ? "Toutes vos ventes ont un coût d'achat renseigné."
                : "Aucune vente pour le moment. Vos ventes apparaîtront ici après votre première commande payée."}
          </p>
        ) : (
          <div className="space-y-2">
            {rows.map((row) => {
              const open = expanded === row.id;
              return (
                <div key={row.id} className="rounded-xl bg-foreground/[0.03] border border-foreground/[0.04] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : row.id)}
                    aria-expanded={open}
                    className="w-full flex items-center gap-3 p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded-xl"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground truncate">{row.itemsLabel}</p>
                        {row.isTest && (
                          <span className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-foreground/5 text-foreground/60 border border-foreground/10">test · simulation</span>
                        )}
                      </div>
                      <p className="text-[11px] text-foreground/50 mt-0.5">
                        {dateLabel(row.createdAt)} · coût {eur(row.productCost)} · frais {eur(row.fees)}
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{eur(row.revenue)}</p>
                        <p className={cn("text-[11px]", row.net == null ? "text-amber-400" : "text-emerald-400")}>
                          net {eur(row.net)}
                        </p>
                      </div>
                      <ChevronDown className={cn("w-4 h-4 text-foreground/40 transition-transform", open && "rotate-180")} />
                    </div>
                  </button>

                  {open && (
                    <div className="px-3 pb-3 border-t border-foreground/[0.05] pt-3">
                      <p className="text-[10px] uppercase tracking-wide text-foreground/40 mb-2">Composition du montant</p>
                      <div className="space-y-1.5">
                        {row.margin.lines.map((line, idx) => (
                          <div key={`${line.label}-${idx}`} className="flex items-center justify-between text-xs gap-3">
                            <span className={cn("text-foreground/60", line.kind === "estimated" && "text-amber-400/80")}>
                              {line.label}{line.kind === "estimated" ? " · estimation" : ""}
                            </span>
                            <span className={cn("font-medium shrink-0", line.kind === "in" ? "text-emerald-400" : line.kind === "out" ? "text-foreground" : "text-amber-400/80")}>
                              {line.kind === "in" ? "+" : line.amount > 0 ? "−" : ""}{eur(line.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                      {row.margin.missing.length > 0 && (
                        <p className="text-[11px] text-amber-400 mt-2">
                          À renseigner : {row.margin.missing.join(", ")}.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
