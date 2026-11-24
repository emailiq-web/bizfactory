import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Send, Mail, MessageCircle, ArrowRight, HelpCircle, Check, Loader2 } from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { GlassCard } from "../components/GlassCard";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { LocationMap } from "../components/ui/location-map";
import { cn } from "../lib/utils";
import { useTranslation } from "../lib/i18n";
import { supabase } from "../lib/supabase";

export default function Contact() {
  const { t } = useTranslation();
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => { setIsLoaded(true); }, []);

  // Form state
  const [formSubject, setFormSubject] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const [formType, setFormType] = useState<"problem" | "suggestion" | "other">("other");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState("");

  const handleSubmit = async () => {
    if (!formSubject || !formMessage) { setFormError("Veuillez remplir tous les champs"); return; }
    setSending(true);
    setFormError("");
    try {
      const { error } = await supabase.from("tickets").insert({
        subject: formSubject,
        message: formMessage,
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
    } catch (e) {
      setFormError(typeof e === "string" ? e : "Erreur lors de l'envoi");
    }
    setSending(false);
  };

  const channels = [
    {
      name: "Telegram",
      icon: Send,
      href: "https://t.me/bizfactory",
      desc: "Rejoignez notre communauté Telegram — réponse sous 5 min",
    },
    {
      name: "Email",
      icon: Mail,
      href: "mailto:contact@bizfactory.fr",
      desc: "contact@bizfactory.fr — réponse sous 24h ouvrées",
    },
    {
      name: "WhatsApp",
      icon: MessageCircle,
      href: "https://wa.me/33123456789",
      desc: "+33 1 23 45 67 89 — support prioritaire par chat",
    },
  ];

  return (
    <div className="min-h-screen" style={{ backgroundColor: "var(--background)" }}>
      <Navbar />
      <div className="relative pt-24 pb-20 px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-20 w-72 h-72 bg-foreground/5 rounded-full blur-[128px] animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-foreground/[0.03] rounded-full blur-[128px] animate-pulse delay-700" />
        </div>

        <div className="relative z-10">
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-16"
          >
            <div className="inline-block mb-4 px-4 py-1.5 border border-foreground/10 rounded-full">
              <span className="text-sm font-medium text-foreground/70">
                {t("contact.badge")}
              </span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-4 text-foreground">
              {t("contact.title")}
            </h1>
            <p className="text-foreground/70 max-w-xl mx-auto">
              {t("contact.subtitle")}
            </p>
          </m.div>

          {/* Contact channels */}
          <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
            {channels.map((ch, i) => {
              const Icon = ch.icon;
              return (
                <m.a
                  key={ch.name}
                  href={ch.href}
                  target={ch.href.startsWith("http") ? "_blank" : undefined}
                  rel={ch.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={cn(
                    "group relative transition-all duration-500 hover:scale-105",
                    isLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
                  )}
                  style={{ transitionDelay: `${i * 100}ms` }}
                >
                  <GlassCard className="text-center relative overflow-hidden h-full border border-foreground/5 hover:border-foreground/20">
                    <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.08),transparent_70%)]" />
                    <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/[0.03] to-transparent" />
                    <div className="relative z-10">
                      <div className="w-14 h-14 mx-auto mb-4 rounded-xl border border-foreground/10 bg-foreground/[0.02] flex items-center justify-center transform transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110">
                        <Icon className="w-7 h-7 text-foreground/70 group-hover:text-foreground transition-colors" />
                      </div>
                      <h3 className="font-grotesk font-semibold text-lg mb-2 text-foreground group-hover:text-foreground transition-colors">
                        {ch.name}
                      </h3>
                      <p className="text-sm text-foreground/70 mb-4 group-hover:text-foreground/70 transition-colors">
                        {ch.desc}
                      </p>
                      <div className="flex items-center justify-center text-foreground/70 group-hover:text-foreground/70 transition-colors gap-1 text-sm font-medium">
                        {t("contact.contact")} <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </div>
                  </GlassCard>
                </m.a>
              );
            })}
          </div>

          {/* Contact Form */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="max-w-2xl mx-auto"
          >
            <GlassCard className="p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center">
                  <HelpCircle className="w-5 h-5 text-sky-400" />
                </div>
                <div>
                  <h2 className="font-grotesk font-semibold text-lg">Envoyer une demande</h2>
                  <p className="text-sm text-foreground/70">Problème, suggestion ou question — on vous répond sous 24h</p>
                </div>
              </div>

              {sent ? (
                <m.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="text-center py-8">
                  <div className="w-16 h-16 mx-auto mb-4 gradient-primary rounded-full flex items-center justify-center">
                    <Check className="w-8 h-8 text-foreground" />
                  </div>
                  <h3 className="font-grotesk text-lg font-bold mb-1">Message envoyé !</h3>
                  <p className="text-sm text-foreground/70">Nous vous répondrons par email dans les plus brefs délais.</p>
                </m.div>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    {(["problem", "suggestion", "other"] as const).map((type) => (
                      <button
                        key={type}
                        onClick={() => setFormType(type)}
                        className={cn(
                          "px-4 py-2 rounded-lg text-sm font-medium transition-all border",
                          formType === type
                            ? "bg-sky-500/20 text-sky-700 dark:text-sky-200 border-sky-500/30"
                            : "bg-foreground/5 text-foreground/70 border-foreground/10 hover:text-foreground"
                        )}
                      >
                        {type === "problem" ? "Problème" : type === "suggestion" ? "Suggestion" : "Autre"}
                      </button>
                    ))}
                  </div>
                  <Input
                    placeholder="Sujet"
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="text-sm"
                  />
                  <textarea
                    placeholder="Décrivez votre demande en détail..."
                    value={formMessage}
                    onChange={(e) => setFormMessage(e.target.value)}
                    className="w-full min-h-[150px] rounded-xl bg-foreground/5 border border-foreground/10 px-4 py-3 text-sm text-foreground placeholder:text-foreground/70 outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60 resize-y"
                  />
                  {formError && <p className="text-sm text-red-400">{formError}</p>}
                  <Button
                    onClick={handleSubmit}
                    disabled={sending || !formSubject || !formMessage}
                    className="w-full gap-2"
                  >
                    {sending ? (
                      <><Loader2 className="w-4 h-4 animate-spin" /> Envoi...</>
                    ) : (
                      <><Send className="w-4 h-4" /> Envoyer la demande</>
                    )}
                  </Button>
                  <p className="text-xs text-foreground/70 text-center">
                    Vous recevrez la réponse par email (contact@bizfactory.fr) et dans votre espace personnel
                  </p>
                </div>
              )}
            </GlassCard>
          </m.div>

          {/* Location */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col items-center mt-16"
          >
            <p className="text-xs font-medium tracking-[0.2em] text-foreground/70 uppercase mb-4">
              {t("contact.location")}
            </p>
            <LocationMap />
          </m.div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
