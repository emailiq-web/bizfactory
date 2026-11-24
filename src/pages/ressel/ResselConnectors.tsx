import { m } from "framer-motion";
import { Store, ShoppingCart, Globe, Database } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";

const connectors = [
  { id: "shopify", name: "Shopify", icon: Store, desc: "Synchronisation des produits et commandes", color: "bg-green-500/10 text-green-400" },
  { id: "woocommerce", name: "WooCommerce", icon: ShoppingCart, desc: "Connexion d'une boutique WooCommerce", color: "bg-purple-500/10 text-purple-400" },
  { id: "etsy", name: "Etsy", icon: Globe, desc: "Import des ventes Etsy", color: "bg-orange-500/10 text-orange-400" },
  { id: "ebay", name: "eBay", icon: Globe, desc: "Synchronisation des annonces eBay", color: "bg-red-500/10 text-red-400" },
  { id: "amazon", name: "Amazon", icon: Database, desc: "Connexion d'un compte Amazon Seller", color: "bg-blue-500/10 text-blue-400" },
];

export default function ResselConnectors() {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div>
        <h2 className="font-grotesk text-xl font-bold text-foreground">Connecteurs E-commerce</h2>
        <p className="text-foreground/60 text-sm mt-1">Connectez vos places de marché et boutiques en ligne</p>
      </div>

      <GlassCard className="p-4 border-amber-500/20">
        <p className="text-sm text-foreground/70">
          Aucun connecteur n'est opérationnel. Aucune boutique n'est actuellement synchronisée.
        </p>
      </GlassCard>

      <div className="grid md:grid-cols-3 gap-4">
        {connectors.map((c) => {
          const Icon = c.icon;
          return (
            <GlassCard key={c.id} className="p-5 flex flex-col h-full">
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center mb-4", c.color)}>
                <Icon className="w-5 h-5 text-foreground" />
              </div>
              <h3 className="font-medium text-foreground mb-1">{c.name}</h3>
              <p className="text-xs text-foreground/50 mb-4">{c.desc}</p>
              <div className="mt-auto pt-4 border-t border-foreground/10">
                <Button size="sm" variant="outline" className="w-full text-xs" disabled>
                  Bientôt disponible
                </Button>
              </div>
            </GlassCard>
          );
        })}
      </div>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-3">Statut des synchronisations</h3>
        <p className="text-sm text-foreground/50">Aucune synchronisation configurée.</p>
      </GlassCard>
    </m.div>
  );
}
