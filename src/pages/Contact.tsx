import { useState } from "react";
import { m } from "framer-motion";
import { Send, Mail, HelpCircle, Check, Loader2, ArrowRight } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { LocationMap } from "../components/ui/location-map";
import { useTranslation } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import "./Contact.css";

type TicketType = "problem" | "suggestion" | "other";

export default function Contact() {
  const { t } = useTranslation();

  const [formSubject, setFormSubject] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formType, setFormType] = useState<TicketType>("other");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState("");

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formSubject.trim() || !formMessage.trim()) {
      setFormError("Veuillez remplir tous les champs.");
      return;
    }
    setSending(true);
    setFormError("");
    try {
      const { error } = await supabase.from("tickets").insert({
        subject: formSubject.trim(),
        message: formMessage.trim(),
        customer_name: "",
        customer_email: "",
        status: "open",
        priority: formType === "problem" ? "high" : "low",
      });
      if (error) throw error;
      setSent(true);
      setFormSubject("");
      setFormMessage("");
      setFormType("other");
      setTimeout(() => setSent(false), 4000);
    } catch {
      setFormError("Erreur lors de l'envoi. Vous pouvez aussi nous écrire à contact@bizfactory.fr.");
    }
    setSending(false);
  };

  const channels = [
    {
      name: "Email",
      icon: Mail,
      href: "mailto:contact@bizfactory.fr",
      desc: "contact@bizfactory.fr — réponse sous 24h ouvrées.",
      cta: "Envoyer un email",
    },
    {
      name: "Formulaire",
      icon: HelpCircle,
      href: "#contact-form",
      desc: "Problème, suggestion ou question — notre équipe vous répond rapidement.",
      cta: "Écrire un message",
    },
  ];

  return (
    <div className="bf-contact">
      <Navbar />
      <main className="wrap" id="main-content">
        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Send aria-hidden="true" />
            {t("contact.badge")}
          </span>
          <h1>
            {t("contact.title")}
          </h1>
          <p>{t("contact.subtitle")}</p>
        </m.header>

        <div className="layout">
          <m.aside
            className="card channels"
            aria-label="Canaux de contact"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.05 }}
          >
            {channels.map((ch) => {
              const Icon = ch.icon;
              const external = ch.href.startsWith("http");
              return (
                <a
                  key={ch.name}
                  className="channel"
                  href={ch.href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener noreferrer" : undefined}
                >
                  <div className="channel-icon" aria-hidden="true">
                    <Icon />
                  </div>
                  <div>
                    <h3>{ch.name}</h3>
                    <p>{ch.desc}</p>
                    <span className="cta">
                      {ch.cta} <ArrowRight aria-hidden="true" />
                    </span>
                  </div>
                </a>
              );
            })}
            <div className="side-note">
              <strong>Contact canonique :</strong> contact@bizfactory.fr. Pour toute demande sensible, privilégiez l’email.
            </div>
          </m.aside>

          <m.section
            className="card"
            id="contact-form"
            aria-label="Formulaire de contact"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
          >
            <div className="form-head">
              <div className="icon" aria-hidden="true">
                <HelpCircle />
              </div>
              <div>
                <h2>Envoyer une demande</h2>
                <p>Problème, suggestion ou question — nous vous répondons dès que possible.</p>
              </div>
            </div>

            {sent ? (
              <div className="success" role="status" aria-live="polite">
                <div className="success-icon" aria-hidden="true">
                  <Check />
                </div>
                <h3>Message envoyé !</h3>
                <p>Votre demande a bien été transmise. Nous vous répondrons par email dans les meilleurs délais.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate>
                <div className="field">
                  <span id="contact-type-label" className="label" style={{ display: "block", marginBottom: 8, fontSize: 13, fontWeight: 700 }}>Type de demande</span>
                  <div className="type-row" role="group" aria-labelledby="contact-type-label">
                    {(["problem", "suggestion", "other"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        className="type-btn"
                        aria-pressed={formType === type}
                        onClick={() => setFormType(type)}
                      >
                        {type === "problem" ? "Problème" : type === "suggestion" ? "Suggestion" : "Autre"}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field">
                  <label htmlFor="contact-subject">Sujet</label>
                  <input
                    id="contact-subject"
                    className="input"
                    type="text"
                    name="subject"
                    autoComplete="off"
                    placeholder="Ex. Question sur mon abonnement"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    required
                  />
                </div>

                <div className="field">
                  <label htmlFor="contact-message">Message</label>
                  <textarea
                    id="contact-message"
                    className="textarea"
                    name="message"
                    placeholder="Décrivez votre demande en détail..."
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    required
                  />
                </div>

                {formError && <p className="form-error" role="alert">{formError}</p>}

                <button type="submit" className="submit" disabled={sending}>
                  {sending ? (
                    <><Loader2 className="animate-spin" aria-hidden="true" /> Envoi...</>
                  ) : (
                    <><Send aria-hidden="true" /> Envoyer la demande</>
                  )}
                </button>
                <p className="form-hint">
                  Vous recevrez une réponse à l’adresse associée à votre compte ou via contact@bizfactory.fr.
                </p>
              </form>
            )}
          </m.section>
        </div>

        <m.section
          className="location"
          aria-label="Localisation"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3, delay: 0.18 }}
        >
          <p>{t("contact.location")}</p>
          <div className="map-shell">
            <LocationMap />
          </div>
        </m.section>
      </main>
      <Footer />
    </div>
  );
}
