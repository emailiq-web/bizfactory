import { m } from "framer-motion";
import { Shield } from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import "./LegalPage.css";

const sections = [
  {
    id: "collecte",
    title: "1. Collecte des données",
    content: "Nous collectons les données nécessaires au fonctionnement du service : nom, adresse email, informations de paiement traitées par Stripe, données d’utilisation de la plateforme, ainsi que les informations liées à vos boutiques et produits.",
  },
  {
    id: "utilisation",
    title: "2. Utilisation des données",
    content: "Vos données sont utilisées pour fournir et améliorer nos services, traiter les paiements, vous assister techniquement et vous envoyer des communications liées au service (factures, mises à jour importantes).",
  },
  {
    id: "partage",
    title: "3. Partage des données",
    content: "Nous ne vendons pas vos données personnelles. Elles peuvent être partagées avec nos sous-traitants (Stripe pour les paiements, Supabase pour l’hébergement, et fournisseurs IA lorsque vous utilisez des fonctionnalités IA) strictement dans le cadre de la fourniture du service.",
  },
  {
    id: "securite",
    title: "4. Sécurité",
    content: "Nous mettons en œuvre des mesures de sécurité techniques et organisationnelles appropriées pour protéger vos données contre tout accès non autorisé, modification, divulgation ou destruction.",
  },
  {
    id: "conservation",
    title: "5. Conservation des données",
    content: "Vos données sont conservées aussi longtemps que votre compte est actif, puis pendant la durée nécessaire pour satisfaire aux obligations légales, comptables ou de preuve.",
  },
  {
    id: "droits",
    title: "6. Vos droits",
    content: "Conformément au RGPD, vous disposez de droits d’accès, de rectification, d’effacement, de limitation, de portabilité et d’opposition. Pour les exercer, contactez-nous à contact@bizfactory.fr.",
  },
  {
    id: "cookies",
    title: "7. Cookies",
    content: "Nous utilisons des cookies essentiels au fonctionnement de la plateforme. Les cookies de mesure d’audience ou analytics, lorsqu’ils sont utilisés, sont configurés dans le respect des règles applicables. Vous pouvez gérer les cookies dans les paramètres de votre navigateur.",
  },
  {
    id: "contact-dpo",
    title: "8. Contact",
    content: "Pour toute question concernant vos données personnelles, contactez-nous à contact@bizfactory.fr.",
  },
];

export default function Privacy() {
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
            Confidentialité
          </span>
          <h1>
            Politique de <span className="purple">confidentialité</span>
          </h1>
          <p>Comment BizFactory collecte, utilise et protège vos données personnelles.</p>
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
                {section.content.includes("contact@bizfactory.fr") ? (
                  <>
                    {section.content.split("contact@bizfactory.fr")[0]}
                    <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a>
                    {section.content.split("contact@bizfactory.fr")[1]}
                  </>
                ) : (
                  section.content
                )}
              </p>
            </section>
          ))}
          <div className="doc-footer">
            Pour toute demande RGPD, contactez <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a>.
          </div>
        </m.article>
      </main>
      <Footer />
    </div>
  );
}
