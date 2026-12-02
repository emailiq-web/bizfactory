import { m } from "framer-motion";
import { Shield } from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import "./LegalPage.css";

type Section = {
  id: string;
  title: string;
  content: string;
  linkLabel?: string;
  href?: string;
  after?: string;
};

const sections: Section[] = [
  {
    id: "acceptation",
    title: "1. Acceptation des conditions",
    content: "En accédant et en utilisant la plateforme BizFactory, vous acceptez d'être lié par les présentes Conditions Générales de Vente. Si vous n'acceptez pas ces conditions, veuillez ne pas utiliser nos services.",
  },
  {
    id: "services",
    title: "2. Description des services",
    content: "BizFactory fournit une plateforme SaaS de génération et gestion de boutiques e-commerce assistée par intelligence artificielle. Les fonctionnalités incluent la création de boutiques, la génération de produits, les outils marketing IA, et l'analyse de données.",
  },
  {
    id: "paiements",
    title: "3. Abonnements et paiements",
    content: "Les frais d'abonnement sont facturés mensuellement ou annuellement selon le plan choisi. Les paiements sont traités via Stripe. Aucun remboursement n'est accordé pour les périodes d'abonnement entamées. Vous pouvez résilier à tout moment depuis votre tableau de bord.",
  },
  {
    id: "credits",
    title: "4. Crédits IA",
    content: "Chaque plan inclut un nombre défini de crédits IA par mois. Les crédits non utilisés expirent en fin de mois et ne sont pas reportés. Des crédits supplémentaires peuvent être achetés séparément.",
  },
  {
    id: "propriete",
    title: "5. Propriété intellectuelle",
    content: "Vous conservez la propriété intellectuelle du contenu que vous générez via notre plateforme. BizFactory ne revendique aucun droit sur vos créations. Notre logiciel, marques et designs restent notre propriété exclusive.",
  },
  {
    id: "utilisation",
    title: "6. Utilisation responsable",
    content: "Vous vous engagez à ne pas utiliser la plateforme pour des activités illégales, la création de contenus frauduleux, ou toute violation des droits des tiers. Nous nous réservons le droit de suspendre tout compte en cas de violation.",
  },
  {
    id: "responsabilite",
    title: "7. Limitation de responsabilité",
    content: "BizFactory ne peut être tenu responsable des dommages indirects, pertes de profits ou interruption d'activité découlant de l'utilisation de la plateforme. Notre responsabilité est limitée au montant payé pour votre abonnement.",
  },
  {
    id: "donnees",
    title: "8. Protection des données",
    content: "Nous collectons et traitons vos données personnelles conformément à notre ",
    linkLabel: "Politique de Confidentialité",
    href: "/legal/confidentialite",
    after: ". En utilisant nos services, vous consentez à cette collecte et à ce traitement.",
  },
  {
    id: "modification",
    title: "9. Modification des conditions",
    content: "Nous nous réservons le droit de modifier ces conditions à tout moment. Les modifications prennent effet 30 jours après leur publication. L'utilisation continue de la plateforme après cette période constitue votre acceptation.",
  },
  {
    id: "droit",
    title: "10. Droit applicable",
    content: "Les présentes conditions sont régies par le droit français. Tout litige relève de la compétence des tribunaux français.",
  },
];

export default function Terms() {
  return (
    <div className="bf-legal">
      <Navbar />
      <main className="wrap" id="main-content">
        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Shield aria-hidden="true" />
            Légal
          </span>
          <h1>
            Conditions générales <span className="purple">de vente</span>
          </h1>
          <p>Conditions d'utilisation de la plateforme BizFactory et de ses services.</p>
          <p className="updated">Dernière mise à jour : 11 mai 2026</p>
        </m.header>

        <m.article
          className="doc"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          {sections.map((section) => (
            <section key={section.id} className="section" aria-labelledby={section.id}>
              <h2 id={section.id}>{section.title}</h2>
              <p>
                {section.content}
                {section.linkLabel && section.href && (
                  <a href={section.href}>{section.linkLabel}</a>
                )}
                {section.after}
              </p>
            </section>
          ))}
          <div className="doc-footer">
            Pour toute question relative aux présentes conditions :{" "}
            <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a>.
          </div>
        </m.article>
      </main>
      <Footer />
    </div>
  );
}
