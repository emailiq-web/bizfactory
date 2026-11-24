import { useState } from "react";
import { m } from "framer-motion";
import { HelpCircle, ChevronDown } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";

const faqs = [
  { q: "Comment trouver les meilleurs produits à revendre ?", r: "Utilisez notre Product Finder IA dans l'onglet dédié. Il analyse les tendances du marché et vous suggère les produits les plus rentables." },
  { q: "Quelle est la marge recommandée pour la revente ?", r: "Nous recommandons une marge minimale de 30% sur le prix d'achat. L'estimateur photo IA vous aide à calculer le prix de vente optimal." },
  { q: "Puis-je vendre sur plusieurs plateformes ?", r: "Oui ! Vous pouvez lister vos produits sur Amazon, eBay, Vinted, Leboncoin et d'autres plateformes simultanément." },
  { q: "Comment gérer les retours et remboursements ?", r: "Nous vous recommandons d'établir une politique de retour claire. La plupart des revendeurs offrent 14 à 30 jours de retour." },
  { q: "L'abonnement Ressel est-il déductible ?", r: "Oui, si vous êtes inscrit en tant qu'auto-entrepreneur ou entreprise, l'abonnement peut être déduit de vos charges." },
];

const faqCategories = [
  { id: "all", label: "Toutes" },
  { id: "product", label: "Produits" },
  { id: "selling", label: "Revente" },
  { id: "billing", label: "Facturation" },
];

export default function ResselSupport() {
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [faqFilter, setFaqFilter] = useState("all");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-grotesk text-2xl font-bold text-foreground">Support</h1>
        <p className="text-foreground/60 text-sm mt-1">FAQ et assistance pour la revente</p>
      </div>

      {/* Contact CTA */}
      <GlassCard className="p-5 bg-gradient-to-r from-emerald-500/[0.04] to-teal-500/[0.04] border-emerald-500/10">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center shrink-0">
              <HelpCircle className="w-6 h-6 text-foreground" />
            </div>
            <div>
              <h3 className="font-grotesk font-semibold text-foreground">Besoin d'aide ?</h3>
              <p className="text-sm text-foreground/50 mt-1">
                Notre équipe est là pour vous aider à réussir votre activité de revente.
              </p>
            </div>
          </div>
          <a
            href="/contact"
            className="px-5 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-sm font-medium text-emerald-300 hover:bg-emerald-500/20 transition shrink-0"
          >
            Nous contacter
          </a>
        </div>
      </GlassCard>

      {/* FAQ */}
      <GlassCard className="p-5">
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-grotesk font-semibold text-foreground">FAQ - Questions fréquentes</h2>
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-foreground/[0.04] border border-foreground/10">
            {faqCategories.map((c) => (
              <button key={c.id} onClick={() => setFaqFilter(c.id)} className={cn(
                "px-2.5 py-1 rounded-md text-[10px] font-medium transition",
                faqFilter === c.id ? "bg-emerald-500/15 text-emerald-300" : "text-foreground/60 hover:text-foreground/60"
              )}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          {faqs.map((faq) => (
            <div key={faq.q} className="rounded-xl bg-foreground/[0.03] border border-foreground/[0.06] overflow-hidden">
              <button
                onClick={() => setOpenFaq(openFaq === faq.q ? null : faq.q)}
                className="w-full flex items-center justify-between p-4 text-left"
              >
                <span className="text-sm font-medium text-foreground/80">{faq.q}</span>
                <ChevronDown className={cn("w-4 h-4 text-foreground/50 transition-transform duration-200", openFaq === faq.q && "rotate-180")} />
              </button>
              {openFaq === faq.q && (
                <m.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} className="px-4 pb-4">
                  <p className="text-sm text-foreground/50 leading-relaxed">{faq.r}</p>
                </m.div>
              )}
            </div>
          ))}
        </div>
      </GlassCard>

      {/* Resources */}
      <div className="grid md:grid-cols-3 gap-4">
        {[
          { title: "Guide du débutant", desc: "Apprenez les bases de la revente en ligne", icon: "📖" },
          { title: "Stratégies de prix", desc: "Comment fixer le bon prix pour chaque produit", icon: "💰" },
          { title: "Optimisation annonces", desc: "Rédigez des annonces qui convertissent", icon: "✍️" },
        ].map((r) => (
          <GlassCard key={r.title} className="p-4 text-center hover:bg-foreground/[0.04] transition-colors cursor-pointer">
            <span className="text-2xl mb-2 block">{r.icon}</span>
            <p className="text-sm font-medium text-foreground">{r.title}</p>
            <p className="text-[11px] text-foreground/60 mt-1">{r.desc}</p>
          </GlassCard>
        ))}
      </div>
    </div>
  );
}
