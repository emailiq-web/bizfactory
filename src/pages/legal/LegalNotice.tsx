import { m } from "framer-motion";
import { Shield } from "lucide-react";
import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import "./LegalPage.css";

export default function LegalNotice() {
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
            Mentions <span className="purple">légales</span>
          </h1>
          <p>Informations légales relatives à l’éditeur et à l’hébergement de la plateforme BizFactory.</p>
          <p className="updated">Dernière mise à jour : 11 mai 2026</p>
        </m.header>

        <m.article
          className="doc"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 }}
        >
          <section className="section" aria-labelledby="editeur">
            <h2 id="editeur">Éditeur de la plateforme</h2>
            <p>
              <strong>BizFactory SAS</strong><br />
              Au capital de 1 000 €<br />
              RCS Paris 987 654 321<br />
              Siège social : 128 Rue de Rivoli, 75001 Paris, France<br />
              N° TVA intracommunautaire : FR98987654321
            </p>
          </section>

          <section className="section" aria-labelledby="directeur">
            <h2 id="directeur">Directeur de la publication</h2>
            <p>
              Thomas Dubois, CEO de BizFactory SAS<br />
              Contact : <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a>
            </p>
          </section>

          <section className="section" aria-labelledby="hebergement">
            <h2 id="hebergement">Hébergement</h2>
            <p>
              Supabase Inc.<br />
              970 Toftrees Ave., State College, PA 16803, USA<br />
              +1 814-205-4123<br />
              Site : <a href="https://supabase.com" target="_blank" rel="noopener noreferrer">https://supabase.com</a>
            </p>
          </section>

          <section className="section" aria-labelledby="pi">
            <h2 id="pi">Propriété intellectuelle</h2>
            <p>
              L’ensemble de la plateforme BizFactory (design, code, marques, logos) est protégé par le droit d’auteur
              et le droit des marques. Toute reproduction ou utilisation sans autorisation est interdite.
            </p>
          </section>

          <section className="section" aria-labelledby="contact">
            <h2 id="contact">Contact</h2>
            <p>
              Email : <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a><br />
              Formulaire : <a href="/contact">/contact</a>
            </p>
          </section>

          <section className="section" aria-labelledby="cnil">
            <h2 id="cnil">CNIL et données personnelles</h2>
            <p>
              Conformément à la loi Informatique et Libertés et au RGPD, vous disposez d’un droit d’accès, de
              rectification, d’effacement, de limitation, de portabilité et d’opposition concernant vos données.
              Pour toute demande : <a href="mailto:contact@bizfactory.fr">contact@bizfactory.fr</a>.
            </p>
          </section>

          <div className="doc-footer">
            Ces mentions légales peuvent être mises à jour. La version publiée sur cette page fait foi.
          </div>
        </m.article>
      </main>
      <Footer />
    </div>
  );
}
