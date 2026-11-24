import { m } from "framer-motion";
import { FileText, Percent, Send } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";

export default function ResselInvoices() {
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Facturation Automatique</h2>
          <p className="text-foreground/60 text-sm mt-1">Générez et envoyez vos factures clients automatiquement</p>
        </div>
        <Button><FileText /> Générer une facture</Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <FileText className="w-5 h-5 text-emerald-400" />
            <h3 className="font-grotesk font-semibold text-foreground">Facturation auto</h3>
          </div>
          <p className="text-sm text-foreground/50 mb-4">Les factures sont générées automatiquement à chaque commande confirmée.</p>
          <Button size="sm" variant="outline" className="w-full">Activer la facturation automatique</Button>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Percent className="w-5 h-5 text-blue-400" />
            <h3 className="font-grotesk font-semibold text-foreground">TVA automatique</h3>
          </div>
          <p className="text-sm text-foreground/50 mb-4">Calcul de la TVA selon le pays de destination du client.</p>
        </GlassCard>

        <GlassCard className="p-6">
          <div className="flex items-center gap-3 mb-4">
            <Send className="w-5 h-5 text-blue-400" />
            <h3 className="font-grotesk font-semibold text-foreground">Envoi email</h3>
          </div>
          <p className="text-sm text-foreground/50 mb-4">Les factures sont envoyées par email au client après paiement.</p>
          <Button size="sm" variant="outline" className="w-full">Tester l'envoi</Button>
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-4">Modèle de facture</h3>
        <div className="bg-foreground/5 rounded-xl p-4 border border-foreground/10">
          <div className="flex justify-between items-start mb-4">
            <div>
              <p className="font-bold text-foreground">BizFactory</p>
              <p className="text-xs text-foreground/50">123 Rue de la Facture, 75000 Paris</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-foreground">Facture n°2026-0001</p>
              <p className="text-xs text-foreground/50">16 nov. 2026</p>
            </div>
          </div>
          <div className="flex justify-between mb-6">
            <div>
              <p className="text-sm font-medium text-foreground">Facturé à</p>
              <p className="text-xs text-foreground/50">Client Exemple</p>
              <p className="text-xs text-foreground/50">email@exemple.com</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-foreground">Total : 89,99 €</p>
              <p className="text-xs text-foreground/50">TVA incluse (20%)</p>
            </div>
          </div>
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="text-foreground/60 border-b border-foreground/5">
                <th className="pb-2">Désignation</th>
                <th className="pb-2 text-right">Quantité</th>
                <th className="pb-2 text-right">Prix unitaire</th>
                <th className="pb-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-foreground/5">
                <td className="py-3 text-foreground">Produit phare - Pack Revendeur</td>
                <td className="py-3 text-foreground/60 text-right">1</td>
                <td className="py-3 text-foreground/60 text-right">74,99 €</td>
                <td className="py-3 text-foreground/60 text-right">74,99 €</td>
              </tr>
              <tr>
                <td className="py-3 text-foreground">Frais de port</td>
                <td className="py-3 text-foreground/60 text-right">1</td>
                <td className="py-3 text-foreground/60 text-right">15,00 €</td>
                <td className="py-3 text-foreground/60 text-right">15,00 €</td>
              </tr>
            </tbody>
          </table>
        </div>
      </GlassCard>
    </m.div>
  );
}
