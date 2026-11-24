import { useState } from "react";
import { m } from "framer-motion";
import { Link } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { Badge } from "../components/ui/badge";
import { Calendar, Clock, ArrowRight } from "lucide-react";

const articles = [
  {
    id: "1", slug: "comment-lancer-boutique-ecommerce-ia",
    title: "Comment lancer votre boutique e-commerce en 5 minutes avec l'IA",
    excerpt: "Découvrez comment BizFactory utilise l'intelligence artificielle pour générer une boutique complète avec produits, design et marketing en quelques clics.",
    date: "12 Mai 2026", readTime: "4 min", category: "Guide",
    image: null, author: "Thomas Dubois",
  },
  {
    id: "2", slug: "top-10-niches-ecommerce-2026",
    title: "Top 10 des niches e-commerce les plus rentables en 2026",
    excerpt: "Analyse des tendances 2026 : fashion durable, tech gadgets, wellness, home deco et plus. Trouvez la niche parfaite pour votre boutique.",
    date: "8 Mai 2026", readTime: "6 min", category: "Tendances",
    image: null, author: "Thomas Dubois",
  },
  {
    id: "3", slug: "meilleures-pratiques-ia-marketing",
    title: "Meilleures pratiques pour le marketing généré par IA",
    excerpt: "Optimisez vos campagnes marketing avec l'IA : génération de contenu, SEO, email marketing et réseaux sociaux automatisés.",
    date: "2 Mai 2026", readTime: "5 min", category: "Marketing",
    image: null, author: "Équipe BizFactory",
  },
  {
    id: "4", slug: "credits-ai-comment-optimiser",
    title: "Comment optimiser vos crédits AI pour maximiser votre ROI",
    excerpt: "Conseils pratiques pour tirer le meilleur parti de vos crédits AI : priorisation, planification et bonnes pratiques.",
    date: "25 Avril 2026", readTime: "3 min", category: "Astuces",
    image: null, author: "Équipe BizFactory",
  },
  {
    id: "5", slug: "comparatif-plans-bizfactory",
    title: "Quel plan BizFactory choisir ? Comparatif complet 2026",
    excerpt: "Free, Starter, Pro ou Enterprise ? Analyse détaillée des fonctionnalités de chaque plan pour vous aider à choisir.",
    date: "18 Avril 2026", readTime: "7 min", category: "Guide",
    image: null, author: "Thomas Dubois",
  },
  {
    id: "6", slug: "gerer-plusieurs-boutiques-ecommerce",
    title: "Gérer plusieurs boutiques e-commerce : mode d'emploi",
    excerpt: "Avec BizFactory, gérez jusqu'à 3 boutiques (plan Pro) ou illimité (Enterprise). Astuces pour une gestion multi-boutique efficace.",
    date: "12 Avril 2026", readTime: "4 min", category: "Guide",
    image: null, author: "Équipe BizFactory",
  },
  {
    id: "7", slug: "ia-generative-ecommerce-2026",
    title: "Comment l'IA générative révolutionne l'e-commerce en 2026",
    excerpt: "De la génération de produits à la personnalisation client, l'IA transforme chaque aspect du e-commerce. Découvrez les innovations BizFactory.",
    date: "5 Avril 2026", readTime: "8 min", category: "Tendances",
    image: null, author: "Thomas Dubois",
  },
  {
    id: "8", slug: "dropshipping-ia-guide-complet",
    title: "Dropshipping avec IA : le guide complet pour débuter",
    excerpt: "Comment lancer un business de dropshipping rentable avec l'aide de l'IA : sélection de produits, optimisation des prix et automatisation.",
    date: "30 Mars 2026", readTime: "6 min", category: "Guide",
    image: null, author: "Équipe BizFactory",
  },
  {
    id: "9", slug: "marketing-influenceurs-automatise",
    title: "Marketing d'influence automatisé : la nouvelle frontière",
    excerpt: "Utilisez l'IA pour identifier, contacter et gérer vos partenariats avec des influenceurs à grande échelle.",
    date: "22 Mars 2026", readTime: "5 min", category: "Marketing",
    image: null, author: "Équipe BizFactory",
  },
];

const categories = ["Tous", "Guide", "Tendances", "Marketing", "Astuces"];

export default function Blog() {
  const [activeCat, setActiveCat] = useState("Tous");

  const filtered = activeCat === "Tous" ? articles : articles.filter(a => a.category === activeCat);

  return (
    <div className="dark min-h-screen bg-black">
      <Navbar />
      <div className="relative pt-24 pb-20 px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-20 w-72 h-72 bg-foreground/5 rounded-full blur-[128px] animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-foreground/[0.03] rounded-full blur-[128px] animate-pulse delay-700" />
        </div>

        <div className="relative z-10 max-w-5xl mx-auto">
          <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-12">
            <div className="inline-block mb-4 px-4 py-1.5 border border-foreground/10 rounded-full">
              <span className="text-sm font-medium text-foreground/70">Blog</span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold text-foreground mb-4">
              Actualités & Guides
            </h1>
            <p className="text-foreground/70 max-w-xl mx-auto">
              Astuces, guides et tendances pour booster votre business e-commerce avec l'IA.
            </p>
          </m.div>

          {/* Categories */}
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCat(cat)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  activeCat === cat
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                    : "bg-foreground/[0.03] text-foreground/70 border border-foreground/10 hover:bg-foreground/10"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Articles */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((article, i) => (
              <m.article
                key={article.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="glass rounded-xl overflow-hidden group cursor-pointer hover:bg-foreground/[0.05] transition-colors"
              >
                <Link to={`/blog/${article.slug}`} className="block p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Badge variant="outline" className="text-[10px] px-2 py-0.5">{article.category}</Badge>
                    <div className="flex items-center gap-1 text-[10px] text-foreground/70">
                      <Clock className="w-3 h-3" /> {article.readTime}
                    </div>
                  </div>
                  <h2 className="font-grotesk font-semibold text-base text-foreground mb-2 group-hover:text-sky-300 transition-colors">
                    {article.title}
                  </h2>
                  <p className="text-xs text-foreground/70 leading-relaxed mb-4">
                    {article.excerpt}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-foreground/70">
                      <Calendar className="w-3 h-3" /> {article.date}
                    </div>
                    <span className="text-sky-400 group-hover:gap-2 transition-all flex items-center gap-1">
                      Lire <ArrowRight className="w-3 h-3" />
                    </span>
                  </div>
                </Link>
              </m.article>
            ))}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
