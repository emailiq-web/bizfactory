import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { Shield } from "lucide-react";

export default function Terms() {
  const sections = [
    { title: "1. Acceptation des conditions", content: "En accédant et en utilisant la plateforme BizFactory, vous acceptez d'être lié par les présentes Conditions Générales de Vente. Si vous n'acceptez pas ces conditions, veuillez ne pas utiliser nos services." },
    { title: "2. Description des services", content: "BizFactory fournit une plateforme SaaS de génération et gestion de boutiques e-commerce assistée par intelligence artificielle. Les fonctionnalités incluent la création de boutiques, la génération de produits, les outils marketing AI, et l'analyse de données." },
    { title: "3. Abonnements et paiements", content: "Les frais d'abonnement sont facturés mensuellement ou annuellement selon le plan choisi. Les paiements sont traités via Stripe. Aucun remboursement n'est accordé pour les périodes d'abonnement entamées. Vous pouvez résilier à tout moment depuis votre tableau de bord." },
    { title: "4. Crédits AI", content: "Chaque plan inclut un nombre défini de crédits AI par mois. Les crédits non utilisés expirent en fin de mois et ne sont pas reportés. Des crédits supplémentaires peuvent être achetés séparément." },
    { title: "5. Propriété intellectuelle", content: "Vous conservez la propriété intellectuelle du contenu que vous générez via notre plateforme. BizFactory ne revendique aucun droit sur vos créations. Notre logiciel, marques et designs restent notre propriété exclusive." },
    { title: "6. Utilisation responsable", content: "Vous vous engagez à ne pas utiliser la plateforme pour des activités illégales, la création de contenus frauduleux, ou toute violation des droits des tiers. Nous nous réservons le droit de suspendre tout compte en cas de violation." },
    { title: "7. Limitation de responsabilité", content: "BizFactory ne peut être tenu responsable des dommages indirects, pertes de profits ou interruption d'activité découlant de l'utilisation de la plateforme. Notre responsabilité est limitée au montant payé pour votre abonnement." },
    { title: "8. Protection des données", content: "Nous collectons et traitons vos données personnelles conformément à notre Politique de Confidentialité. En utilisant nos services, vous consentez à cette collecte et à ce traitement." },
    { title: "9. Modification des conditions", content: "Nous nous réservons le droit de modifier ces conditions à tout moment. Les modifications prennent effet 30 jours après leur publication. L'utilisation continue de la plateforme après cette période constitue votre acceptation." },
    { title: "10. Droit applicable", content: "Les présentes conditions sont régies par le droit français. Tout litige relève de la compétence des tribunaux français." },
  ];

  return (
    <div className="min-h-screen bg-black">
      <Navbar />
      <div className="relative pt-24 pb-20 px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 right-20 w-72 h-72 bg-foreground/5 rounded-full blur-[128px] animate-pulse" />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto">
          <div className="text-center mb-12 animate-element">
            <div className="inline-flex items-center gap-2 mb-4 px-4 py-1.5 border border-foreground/10 rounded-full">
              <Shield className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-medium text-foreground/60">Légal</span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold text-foreground mb-4">
              Conditions Générales de Vente
            </h1>
            <p className="text-foreground/50">Dernière mise à jour : 11 Mai 2026</p>
          </div>

          <div className="space-y-6">
            {sections.map((section, i) => (
              <div key={i} className="glass rounded-xl p-6 animate-element" style={{ animationDelay: `${i * 0.08}s` }}>
                <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">{section.title}</h2>
                <p className="text-sm text-foreground/50 leading-relaxed">{section.content}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
