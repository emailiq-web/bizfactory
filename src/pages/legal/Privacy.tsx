import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { Shield } from "lucide-react";

export default function Privacy() {
  const sections = [
    { title: "1. Collecte des données", content: "Nous collectons les données suivantes : nom, adresse email, informations de paiement (traitées par Stripe), données d'utilisation de la plateforme, et informations sur vos boutiques et produits générés." },
    { title: "2. Utilisation des données", content: "Vos données sont utilisées pour fournir et améliorer nos services, traiter les paiements, vous assister techniquement, et vous envoyer des communications liées au service (factures, mises à jour)." },
    { title: "3. Partage des données", content: "Nous ne vendons pas vos données personnelles. Elles peuvent être partagées avec nos sous-traitants (Stripe pour les paiements, OpenAI pour la génération AI, Supabase pour l'hébergement) strictement dans le cadre de la fourniture du service." },
    { title: "4. Sécurité", content: "Nous mettons en œuvre des mesures de sécurité techniques et organisationnelles appropriées pour protéger vos données contre tout accès non autorisé, modification, divulgation ou destruction." },
    { title: "5. Conservation des données", content: "Vos données sont conservées aussi longtemps que votre compte est actif, et jusqu'à 12 mois après la résiliation pour satisfaire aux obligations légales et comptables." },
    { title: "6. Vos droits", content: "Conformément au RGPD, vous disposez des droits d'accès, de rectification, d'effacement, de limitation, de portabilité et d'opposition. Pour les exercer, contactez-nous à contact@bizfactory.fr." },
    { title: "7. Cookies", content: "Nous utilisons des cookies essentiels au fonctionnement de la plateforme. Des cookies analytics (via Plausible) sont utilisés de manière anonyme pour comprendre l'utilisation du site. Vous pouvez les désactiver dans les paramètres de votre navigateur." },
    { title: "8. Contact DPO", content: "Pour toute question concernant vos données personnelles, contactez notre Délégué à la Protection des Données : contact@bizfactory.fr." },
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
              <span className="text-sm font-medium text-foreground/60">Confidentialité</span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold text-foreground mb-4">
              Politique de Confidentialité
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
