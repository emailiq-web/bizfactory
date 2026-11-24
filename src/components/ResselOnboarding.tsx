import { useState } from "react";
import { m, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, ShoppingCart, Package, Building2, Truck, RotateCcw, Users,
  TrendingUp, Percent, Landmark, DollarSign, BarChart3, Eye, AlertTriangle,
  FileText, Upload, BellPlus, Link2, Sparkles, Camera, Bell, MessageSquare, ChevronRight, ChevronLeft,
} from "lucide-react";
import { cn } from "../lib/utils";

interface Step {
  icon: React.FC<{ className?: string }>;
  title: string;
  desc: string;
  section: string;
}

const steps: Step[] = [
  { icon: LayoutDashboard, title: "Vue d'ensemble", desc: "Tableau de bord principal avec vos statistiques clés : revenus, commandes, produits populaires et accès rapide aux outils IA.", section: "📊 Dashboard" },
  { icon: ShoppingCart, title: "Commandes", desc: "Suivez toutes vos ventes en temps réel. Filtrez par statut (livré, expédié, en attente) et recherchez facilement.", section: "📦 Gestion opérationnelle" },
  { icon: Package, title: "Produits", desc: "Gérez votre catalogue produits : stock, prix d'achat et de vente, marges, statuts (actif/rupture/archivé).", section: "📦 Gestion opérationnelle" },
  { icon: Building2, title: "Fournisseurs", desc: "Carnet d'adresses de vos fournisseurs avec notes, délais de livraison et historique des achats.", section: "📦 Gestion opérationnelle" },
  { icon: Truck, title: "Expéditions", desc: "Suivez tous vos colis : transporteur, numéro de suivi, statut et date estimée de livraison.", section: "📦 Gestion opérationnelle" },
  { icon: RotateCcw, title: "Retours & Remb.", desc: "Gérez les retours produits, approuvez ou refusez les remboursements et suivez les motifs.", section: "📦 Gestion opérationnelle" },
  { icon: Users, title: "Clients", desc: "Carnet clients complet avec historique d'achats, dépenses totales et statut de fidélité.", section: "📦 Gestion opérationnelle" },
  { icon: TrendingUp, title: "Revenus & Profits", desc: "Analysez vos performances financières : évolution mensuelle, répartition par plateforme et conseils IA.", section: "💰 Revenus & Conformité" },
  { icon: Percent, title: "Marge par Plateforme", desc: "Visualisez vos marges nettes après commissions et frais pour chaque plateforme (Amazon, eBay, Vinted...).", section: "💰 Revenus & Conformité" },
  { icon: Landmark, title: "Rapports Fiscaux", desc: "Estimez votre TVA, charges sociales et impôt sur le revenu. Idéal pour votre déclaration.", section: "💰 Revenus & Conformité" },
  { icon: DollarSign, title: "Abonnement", desc: "Gérez votre abonnement Ressel Elite, consultez vos factures et changez de plan.", section: "💰 Revenus & Conformité" },
  { icon: BarChart3, title: "Analytics", desc: "Analysez les tendances : meilleurs jours de vente, performances par catégorie et taux de conversion.", section: "🤖 Analytics & IA" },
  { icon: Eye, title: "Pricing Dynamique", desc: "L'IA analyse le marché et vous suggère les prix optimaux pour chaque produit en temps réel.", section: "🤖 Analytics & IA" },
  { icon: TrendingUp, title: "Analyse Concurrents", desc: "Surveillez les prix de vos concurrents sur chaque plateforme pour ajuster votre stratégie.", section: "🤖 Analytics & IA" },
  { icon: AlertTriangle, title: "Prévisions Stock", desc: "Anticipez les ruptures : l'IA vous indique quand commander et combien d'unités.", section: "🤖 Analytics & IA" },
  { icon: FileText, title: "Rapports & Export", desc: "Exportez vos données en CSV ou PDF pour votre comptabilité ou analyse externe.", section: "🤖 Analytics & IA" },
  { icon: Upload, title: "Import/Export CSV", desc: "Importez en masse vos produits et commandes, ou exportez vos données.", section: "⚡ Productivité" },
  { icon: BellPlus, title: "Règles Notifications", desc: "Personnalisez vos alertes : stock critique, baisses de prix, tendances, expéditions retardées.", section: "⚡ Productivité" },
  { icon: Link2, title: "Multi-comptes", desc: "Connectez vos comptes Amazon, eBay, Vinted et Leboncoin pour synchroniser vos ventes.", section: "⚡ Productivité" },
  { icon: Sparkles, title: "Product Finder IA", desc: "Trouvez les produits les plus rentables à revendre grâce à l'analyse des tendances du marché.", section: "🤖 Outils IA" },
  { icon: Camera, title: "Estimateur Photo IA", desc: "Prenez une photo d'un produit et l'IA estime son prix de revente et sa marge potentielle.", section: "🤖 Outils IA" },
  { icon: Bell, title: "Alertes IA", desc: "Recevez des notifications intelligentes : opportunités, baisses fournisseurs, ruptures de stock.", section: "🤖 Outils IA" },
  { icon: MessageSquare, title: "Support", desc: "FAQ, guides et assistance pour vous aider à réussir votre activité de revente.", section: "❓ Support" },
];

interface Props {
  onClose: () => void;
}

export default function ResselOnboarding({ onClose }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const step = steps[currentStep];
  const isLast = currentStep === steps.length - 1;
  const isFirst = currentStep === 0;

  const getSectionColor = (section: string) => {
    if (section.includes("Dashboard")) return "from-emerald-400 to-teal-500";
    if (section.includes("Gestion")) return "from-blue-400 to-indigo-500";
    if (section.includes("Revenus")) return "from-amber-400 to-orange-500";
    if (section.includes("Analytics")) return "from-violet-400 to-purple-500";
    if (section.includes("Productivité")) return "from-sky-400 to-cyan-500";
    if (section.includes("Outils")) return "from-pink-400 to-rose-500";
    return "from-emerald-400 to-teal-500";
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <m.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <AnimatePresence mode="wait">
        <m.div
          key={currentStep}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          className="relative z-10 w-full max-w-lg mx-4"
        >
          <div className="bg-[#0a0a0a] border border-foreground/[0.08] rounded-2xl overflow-hidden shadow-2xl shadow-emerald-500/5">
            {/* Progress bar */}
            <div className="h-1 bg-foreground/5">
              <m.div
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-500"
                initial={{ width: 0 }}
                animate={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>

            {/* Header section badge */}
            <div className="px-6 pt-5 pb-2">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r text-foreground",
                  getSectionColor(step.section)
                )}>
                  {step.section}
                </span>
                <span className="text-[10px] text-foreground/50 ml-auto">
                  {currentStep + 1} / {steps.length}
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="px-6 py-5">
              <div className="flex items-center gap-4 mb-4">
                <div className={cn(
                  "w-12 h-12 rounded-xl bg-gradient-to-br flex items-center justify-center shrink-0",
                  getSectionColor(step.section)
                )}>
                  <step.icon className="w-6 h-6 text-foreground" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">{step.title}</h3>
                  <p className="text-xs text-foreground/50 mt-0.5">Section {step.section}</p>
                </div>
              </div>
              <p className="text-sm text-foreground/60 leading-relaxed">{step.desc}</p>
            </div>

            {/* Actions */}
            <div className="px-6 pb-5 flex items-center justify-between gap-3">
              <button
                onClick={onClose}
                className="px-3 py-2 rounded-lg text-xs text-foreground/50 hover:text-foreground/60 transition"
              >
                {isLast ? "Fermer" : "Passer"}
              </button>
              <div className="flex items-center gap-2">
                {!isFirst && (
                  <button
                    onClick={() => setCurrentStep((p) => p - 1)}
                    className="flex items-center gap-1 px-3 py-2 rounded-lg bg-foreground/[0.04] text-xs text-foreground/60 hover:bg-foreground/[0.06] transition"
                  >
                    <ChevronLeft className="w-3 h-3" /> Précédent
                  </button>
                )}
                <button
                  onClick={() => isLast ? onClose() : setCurrentStep((p) => p + 1)}
                  className={cn(
                    "flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-medium transition",
                    isLast
                      ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-foreground"
                      : "bg-foreground/10 text-foreground hover:bg-foreground/15"
                  )}
                >
                  {isLast ? "✅ Terminer" : "Suivant"}
                  {!isLast && <ChevronRight className="w-3 h-3" />}
                </button>
              </div>
            </div>
          </div>
        </m.div>
      </AnimatePresence>
    </div>
  );
}
