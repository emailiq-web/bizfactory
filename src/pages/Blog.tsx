import { useState } from "react";
import { m } from "framer-motion";
import { Link } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { ArrowRight, Calendar, Clock, Sparkles } from "lucide-react";
import "./Blog.css";

type BlogArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readTime: string;
  category: string;
  author: string;
  /** Un article sans page rédigée reste listé, mais n'est pas cliquable. */
  available?: boolean;
};

/**
 * Les six premiers articles ont une page `/blog/:slug` complète (`BlogPost.tsx`).
 * Les trois suivants n'ont pas encore de contenu : ils sont affichés comme
 * « bientôt » plutôt que de mener à une page « article introuvable ».
 */
const articles: BlogArticle[] = [
  {
    id: "1", slug: "comment-lancer-boutique-ecommerce-ia",
    title: "Comment lancer votre boutique e-commerce en 5 minutes avec l'IA",
    excerpt: "Découvrez comment BizFactory utilise l'intelligence artificielle pour générer une boutique complète avec produits, design et marketing en quelques clics.",
    date: "10 Mai 2026", readTime: "4 min", category: "Guide",
    author: "Thomas Dubois", available: true,
  },
  {
    id: "2", slug: "top-10-niches-ecommerce-2026",
    title: "Top 10 des niches e-commerce les plus rentables en 2026",
    excerpt: "Analyse des tendances 2026 : fashion durable, tech gadgets, wellness, home deco et plus. Trouvez la niche parfaite pour votre boutique.",
    date: "5 Mai 2026", readTime: "6 min", category: "Tendances",
    author: "Thomas Dubois", available: true,
  },
  {
    id: "3", slug: "meilleures-pratiques-ia-marketing",
    title: "Meilleures pratiques pour le marketing généré par IA",
    excerpt: "Optimisez vos campagnes marketing avec l'IA : génération de contenu, SEO, email marketing et réseaux sociaux automatisés.",
    date: "28 Avril 2026", readTime: "5 min", category: "Marketing",
    author: "Équipe BizFactory", available: true,
  },
  {
    id: "4", slug: "credits-ai-comment-optimiser",
    title: "Comment optimiser vos crédits AI pour maximiser votre ROI",
    excerpt: "Conseils pratiques pour tirer le meilleur parti de vos crédits AI : priorisation, planification et bonnes pratiques.",
    date: "20 Avril 2026", readTime: "3 min", category: "Astuces",
    author: "Équipe BizFactory", available: true,
  },
  {
    id: "5", slug: "comparatif-plans-bizfactory",
    title: "Quel plan BizFactory choisir ? Comparatif complet 2026",
    excerpt: "Free, Starter, Pro ou Enterprise ? Analyse détaillée des fonctionnalités de chaque plan pour vous aider à choisir.",
    date: "15 Avril 2026", readTime: "7 min", category: "Guide",
    author: "Thomas Dubois", available: true,
  },
  {
    id: "6", slug: "gerer-plusieurs-boutiques-ecommerce",
    title: "Gérer plusieurs boutiques e-commerce : mode d'emploi",
    excerpt: "Avec BizFactory, gérez jusqu'à 3 boutiques (plan Pro) ou illimité (Enterprise). Astuces pour une gestion multi-boutique efficace.",
    date: "8 Avril 2026", readTime: "4 min", category: "Guide",
    author: "Équipe BizFactory", available: true,
  },
  {
    id: "7", slug: "ia-generative-ecommerce-2026",
    title: "Comment l'IA générative révolutionne l'e-commerce en 2026",
    excerpt: "De la génération de produits à la personnalisation client, l'IA transforme chaque aspect du e-commerce. Découvrez les innovations BizFactory.",
    date: "5 Avril 2026", readTime: "8 min", category: "Tendances",
    author: "Thomas Dubois",
  },
  {
    id: "8", slug: "dropshipping-ia-guide-complet",
    title: "Dropshipping avec IA : le guide complet pour débuter",
    excerpt: "Comment lancer un business de dropshipping rentable avec l'aide de l'IA : sélection de produits, optimisation des prix et automatisation.",
    date: "30 Mars 2026", readTime: "6 min", category: "Guide",
    author: "Équipe BizFactory",
  },
  {
    id: "9", slug: "marketing-influenceurs-automatise",
    title: "Marketing d'influence automatisé : la nouvelle frontière",
    excerpt: "Utilisez l'IA pour identifier, contacter et gérer vos partenariats avec des influenceurs à grande échelle.",
    date: "22 Mars 2026", readTime: "5 min", category: "Marketing",
    author: "Équipe BizFactory",
  },
];

const categories = ["Tous", "Guide", "Tendances", "Marketing", "Astuces"];

function Meta({ article }: { article: BlogArticle }) {
  return (
    <div className="card-top">
      <span className="badge">{article.category}</span>
      <span className="read-time">
        <Clock aria-hidden="true" /> {article.readTime}
      </span>
    </div>
  );
}

export default function Blog() {
  const [activeCat, setActiveCat] = useState("Tous");

  const filtered =
    activeCat === "Tous" ? articles : articles.filter((a) => a.category === activeCat);
  const featured = activeCat === "Tous" ? filtered[0] : null;
  const rest = featured ? filtered.slice(1) : filtered;

  return (
    <div className="bf-blog">
      <Navbar />
      <main className="wrap" id="main-content">
        <m.header
          className="hero"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <span className="eyebrow">
            <Sparkles aria-hidden="true" />
            Blog
          </span>
          <h1>Actualités &amp; Guides</h1>
          <p>
            Astuces, guides et tendances pour booster votre business e-commerce
            avec l&apos;IA.
          </p>
        </m.header>

        <div className="filters" role="group" aria-label="Filtrer les articles par catégorie">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              className="filter"
              aria-pressed={activeCat === cat}
              onClick={() => setActiveCat(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {featured && (
          <m.article
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Link to={`/blog/${featured.slug}`} className="featured">
              <div className="featured-body">
                <div className="card-top">
                  <span className="badge">À la une</span>
                  <span className="read-time">
                    <Clock aria-hidden="true" /> {featured.readTime}
                  </span>
                </div>
                <h2>{featured.title}</h2>
                <p>{featured.excerpt}</p>
                <div className="cta-row">
                  <span className="more">
                    Lire l&apos;article <ArrowRight aria-hidden="true" />
                  </span>
                  <span className="read-time">
                    <Calendar aria-hidden="true" /> {featured.date}
                  </span>
                </div>
              </div>
              <div className="featured-visual" aria-hidden="true">
                <span className="stamp">{featured.category}</span>
                <span className="monogram">BF</span>
              </div>
            </Link>
          </m.article>
        )}

        <div className="grid" style={{ marginTop: featured ? 18 : 0 }}>
          {rest.map((article, i) => {
            const body = (
              <>
                <Meta article={article} />
                <h3>{article.title}</h3>
                <p>{article.excerpt}</p>
                <div className="card-foot">
                  <span className="date">
                    <Calendar aria-hidden="true" /> {article.date}
                  </span>
                  <span className="more">
                    {article.available ? (
                      <>
                        Lire <ArrowRight aria-hidden="true" />
                      </>
                    ) : (
                      "Bientôt"
                    )}
                  </span>
                </div>
              </>
            );

            return (
              <m.article
                key={article.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i, 6) * 0.04 }}
              >
                {article.available ? (
                  <Link to={`/blog/${article.slug}`} className="card">
                    {body}
                  </Link>
                ) : (
                  <div className="card" aria-disabled="true">
                    {body}
                  </div>
                )}
              </m.article>
            );
          })}
        </div>
      </main>
      <Footer />
    </div>
  );
}
