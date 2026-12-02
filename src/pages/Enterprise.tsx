import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Crown, Shield, Server, Headphones, Check } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { LocationMap } from "../components/ui/location-map";
import "./Enterprise.css";

const highlights = [
  { icon: Crown, label: "Marque blanche", desc: "Revendez la plateforme sous votre propre marque." },
  { icon: Server, label: "Infrastructure dédiée", desc: "Serveurs dédiés et SLA 99,9 % de disponibilité." },
  { icon: Shield, label: "Sécurité renforcée", desc: "Audits de sécurité, chiffrement AES-256, SSO." },
  { icon: Headphones, label: "Support prioritaire", desc: "Manager dédié et support technique prioritaire." },
];

const included = [
  "Boutiques illimitées",
  "Crédits IA illimités",
  "Marque blanche complète",
  "Accès API complet",
  "Domaine personnalisé",
  "Base de données dédiée",
  "CDN haute performance",
  "Export de données",
  "Webhooks personnalisés",
  "Audit de sécurité",
  "Formation équipe",
  "SLA 99,9 %",
];

export default function Enterprise() {
  const navigate = useNavigate();

  return (
    <div className="bf-enterprise">
      <Navbar />
      <main className="wrap" id="main-content">
        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Crown aria-hidden="true" />
            Enterprise
          </span>
          <h1>
            Solutions <span className="purple">Enterprise</span>
          </h1>
          <p>
            Basé à Paris. Présent dans le monde entier. Des solutions sur mesure pour les grandes
            entreprises et les agences.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate("/plan-checkout/enterprise")}
            >
              <Crown aria-hidden="true" /> Choisir Enterprise
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => navigate("/contact")}>
              Contacter les ventes
            </button>
          </div>
        </m.header>

        <section className="highlights" aria-label="Points forts Enterprise">
          {highlights.map((h, i) => {
            const Icon = h.icon;
            return (
              <m.article
                key={h.label}
                className="card highlight"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.06 }}
              >
                <div className="icon" aria-hidden="true">
                  <Icon />
                </div>
                <h3>{h.label}</h3>
                <p>{h.desc}</p>
              </m.article>
            );
          })}
        </section>

        <m.section
          className="card includes"
          aria-label="Fonctionnalités incluses"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
        >
          <h2>Tout est inclus</h2>
          <ul className="features">
            {included.map((f) => (
              <li key={f}>
                <Check aria-hidden="true" />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </m.section>

        <m.section
          className="location"
          aria-label="Localisation"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.28 }}
        >
          <p>Notre emplacement — Paris</p>
          <div className="map-shell">
            <LocationMap />
          </div>
        </m.section>
      </main>
      <Footer />
    </div>
  );
}
