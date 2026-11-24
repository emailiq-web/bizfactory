import { m } from "framer-motion";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { LocationMap } from "../components/ui/location-map";
import { GlassCard } from "../components/GlassCard";
import { GradientText } from "../components/GradientText";
import { Button } from "../components/ui/button";
import { Crown, Shield, Server, Headphones, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";

const highlights = [
  { icon: Crown, label: "Marque blanche", desc: "Revendez la plateforme sous votre propre marque" },
  { icon: Server, label: "Infrastructure dédiée", desc: "Serveurs dédiés et SLA 99.9% de disponibilité" },
  { icon: Shield, label: "Sécurité renforcée", desc: "Audits de sécurité, chiffrement AES-256, SSO" },
  { icon: Headphones, label: "Support prioritaire", desc: "Manager dédié et support technique 24/7" },
];

export default function Enterprise() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-black">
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
              <span className="text-sm font-medium text-foreground/60">Enterprise</span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold mb-4 text-foreground">
              Solutions <GradientText>Enterprise</GradientText>
            </h1>
            <p className="text-foreground/60 max-w-xl mx-auto mb-8">
              Basé à Paris. Présent dans le monde entier. Des solutions sur mesure pour les grandes entreprises et les agences.
            </p>
            <div className="flex justify-center gap-4">
              <Button size="lg" className="gap-2" onClick={() => navigate("/plan-checkout/enterprise")}>
                <Crown className="w-5 h-5" /> Choisir Enterprise
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate("/contact")}>
                Contacter les ventes
              </Button>
            </div>
          </m.div>

          {/* Highlights */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto mb-20">
            {highlights.map((h, i) => {
              const Icon = h.icon;
              return (
          <m.div
                  key={h.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                >
                  <GlassCard className="p-6 text-center h-full">
                    <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-gradient-to-br from-amber-500/20 to-orange-500/10 border border-amber-500/20 flex items-center justify-center">
                      <Icon className="w-6 h-6 text-amber-400" />
                    </div>
                    <h3 className="font-grotesk font-semibold text-lg text-foreground mb-2">{h.label}</h3>
                    <p className="text-sm text-foreground/50">{h.desc}</p>
                  </GlassCard>
                </m.div>
              );
            })}
          </div>

          {/* Features list */}
          <m.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="max-w-3xl mx-auto mb-16"
          >
            <GlassCard className="p-8">
              <h2 className="font-grotesk text-2xl font-bold text-foreground mb-6">Tout est inclus</h2>
              <div className="grid md:grid-cols-2 gap-4">
                {[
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
                  "SLA 99.9%",
                ].map((f) => (
                  <div key={f} className="flex items-center gap-3 text-sm">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-foreground/70">{f}</span>
                  </div>
                ))}
              </div>
            </GlassCard>
          </m.div>

          {/* Map */}
          <m.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col items-center"
          >
            <p className="text-xs font-medium tracking-[0.2em] text-foreground/50 uppercase mb-4">
              Notre emplacement — Paris
            </p>
            <LocationMap />
          </m.div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
