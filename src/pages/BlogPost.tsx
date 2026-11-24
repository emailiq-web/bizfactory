import { useParams, Link } from "react-router-dom";
import { m } from "framer-motion";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { ReadingProgress } from "../components/ReadingProgress";
import { ArrowLeft, Calendar, Clock } from "lucide-react";

const articles = [
  {
    id: "1", slug: "comment-lancer-boutique-ecommerce-ia",
    title: "Comment lancer votre boutique e-commerce en 5 minutes avec l'IA",
    date: "10 Mai 2026", readTime: "4 min", category: "Guide",
    author: "Thomas Dubois",
    content: [
      { type: "paragraph", text: "Lancer une boutique e-commerce n'a jamais été aussi simple. Grâce aux avancées de l'intelligence artificielle, des plateformes comme BizFactory permettent de créer une boutique complète en moins de 5 minutes. Fini les semaines de développement et les milliers d'euros d'investissement." },
      { type: "heading", text: "1. Choisissez votre niche" },
      { type: "paragraph", text: "La première étape consiste à définir votre niche. BizFactory vous propose une sélection de niches rentables pré-analysées par notre IA : mode streetwear, gadgets tech, bien-être, décoration intérieure, et bien d'autres. L'IA évalue automatiquement la concurrence, la demande et les marges potentielles." },
      { type: "heading", text: "2. Générez votre boutique en un clic" },
      { type: "paragraph", text: "Une fois votre niche choisie, l'IA génère automatiquement l'intégralité de votre boutique : le nom, le logo, le design, les couleurs, la typographie, et même une sélection de produits avec descriptions, prix et catégories. Vous obtenez une boutique prête à vendre, avec un design professionnel et responsive." },
      { type: "heading", text: "3. Personnalisez selon vos envies" },
      { type: "paragraph", text: "Bien que l'IA fasse le gros du travail, vous gardez le contrôle total. Vous pouvez modifier chaque élément : changer les couleurs, ajuster les prix, réécrire les descriptions, ajouter vos propres produits. L'IA vous suggère des optimisations basées sur les meilleures pratiques du e-commerce." },
      { type: "heading", text: "4. Lancez-vous immédiatement" },
      { type: "paragraph", text: "Votre boutique est hébergée sur un sous-domaine BizFactory, prête à recevoir des commandes. Vous pouvez connecter votre propre domaine personnalisé, configurer vos moyens de paiement (Stripe) et commencer à vendre. L'IA continue de vous assister avec des suggestions d'optimisation et des alertes de tendances." },
      { type: "paragraph", text: "Avec BizFactory, le e-commerce n'a jamais été aussi accessible. Que vous soyez débutant ou expert, notre plateforme vous offre tous les outils pour réussir en ligne, sans compétences techniques requises." },
    ],
  },
  {
    id: "2", slug: "top-10-niches-ecommerce-2026",
    title: "Top 10 des niches e-commerce les plus rentables en 2026",
    date: "5 Mai 2026", readTime: "6 min", category: "Tendances",
    author: "Thomas Dubois",
    content: [
      { type: "paragraph", text: "Le e-commerce continue d'évoluer rapidement. Pour réussir en 2026, le choix de la niche est plus important que jamais. Voici notre analyse des 10 niches les plus prometteuses, basée sur les données de marché et les tendances de consommation actuelles." },
      { type: "heading", text: "1. Mode durable et éthique" },
      { type: "paragraph", text: "La mode durable n'est plus une tendance mais une nécessité. Les consommateurs sont de plus en plus sensibles à l'impact environnemental de leurs achats. Une boutique spécialisée dans les vêtements éco-responsables, les matières recyclées ou la production locale a un fort potentiel de croissance." },
      { type: "heading", text: "2. Gadgets tech et domotique" },
      { type: "paragraph", text: "Les accessoires connectés et la domotique continuent de séduire. Chargeurs sans fil, hubs USB-C, enceintes intelligentes, ampoules connectées — des produits à forte marge avec une demande constante et un renouvellement rapide." },
      { type: "heading", text: "3. Bien-être et santé naturelle" },
      { type: "paragraph", text: "Compléments alimentaires, huiles essentielles, équipement de yoga, méditation. Le bien-être est devenu une priorité pour une large population. Les produits naturels et bio sont particulièrement recherchés." },
      { type: "heading", text: "4. Décoration intérieure personnalisée" },
      { type: "paragraph", text: "Avec le télétravail qui s'installe, les gens investissent davantage dans leur espace de vie. Vases artisanaux, luminaires design, coussins personnalisés — une niche avec une forte valeur ajoutée perçue." },
      { type: "heading", text: "5. Accessoires pour animaux" },
      { type: "paragraph", text: "Les propriétaires d'animaux dépensent sans compter pour leurs compagnons. Jouets intelligents, gamelles connectées, vêtements pour animaux, accessoires de voyage. Un marché en pleine expansion." },
      { type: "heading", text: "6. Produits zéro déchet" },
      { type: "paragraph", text: "Gourdes réutilisables, emballages en cire d'abeille, brosses à dents en bambou, kits de compostage. La conscience écologique pousse les consommateurs vers des alternatives durables." },
      { type: "heading", text: "7. Équipement de voyage" },
      { type: "paragraph", text: "Organiseurs de valise, coussins de voyage ergonomiques, chargeurs portables, sacs anti-vol. Le retour massif du tourisme post-pandémie booste ce secteur." },
      { type: "heading", text: "8. Fitness à domicile" },
      { type: "paragraph", text: "Élastiques de résistance, tapis de yoga, haltères ajustables, vêtements de sport techniques. La salle de sport à domicile reste une tendance forte." },
      { type: "heading", text: "9. Alimentation spécialisée" },
      { type: "paragraph", text: "Snacks healthy, cafés de spécialité, thés rares, épices du monde. L'alimentation premium et spécialisée séduit une clientèle prête à payer plus pour la qualité." },
      { type: "heading", text: "10. Fournitures pour créateurs" },
      { type: "paragraph", text: "Matériel de calligraphie, kits de peinture, carnets artisanaux, stylos de luxe. La créativité est en vogue, et les créateurs cherchent du matériel de qualité." },
      { type: "paragraph", text: "Ces niches offrent toutes un bon équilibre entre demande, marge et concurrence. Avec BizFactory, vous pouvez lancer une boutique dans n'importe laquelle de ces niches en quelques minutes." },
    ],
  },
  {
    id: "3", slug: "meilleures-pratiques-ia-marketing",
    title: "Meilleures pratiques pour le marketing généré par IA",
    date: "28 Avril 2026", readTime: "5 min", category: "Marketing",
    author: "Équipe BizFactory",
    content: [
      { type: "paragraph", text: "L'intelligence artificielle transforme le marketing digital. Des campagnes d'emailing aux réseaux sociaux, l'IA permet de créer du contenu personnalisé à grande échelle. Voici comment tirer le meilleur parti de ces outils." },
      { type: "heading", text: "1. Personnalisation à grande échelle" },
      { type: "paragraph", text: "L'IA analyse le comportement de vos visiteurs pour créer des messages personnalisés. Avec BizFactory, chaque visiteur voit des recommandations de produits adaptées à ses centres d'intérêt, augmentant significativement les taux de conversion." },
      { type: "heading", text: "2. SEO automatisé" },
      { type: "paragraph", text: "L'IA génère automatiquement des méta-descriptions, des balises title, des slugs optimisés et du contenu structuré pour le référencement. Elle analyse les mots-clés les plus performants de votre niche et optimise chaque page de produit." },
      { type: "heading", text: "3. Email marketing intelligent" },
      { type: "paragraph", text: "Créez des séquences d'emails automatisées : bienvenue, abandon de panier, relance client, offres spéciales. L'IA rédige les sujets et les corps d'email avec un taux d'ouverture moyen supérieur de 40% aux emails rédigés manuellement." },
      { type: "heading", text: "4. Réseaux sociaux automatisés" },
      { type: "paragraph", text: "Générez des posts pour Instagram, Facebook, Twitter et LinkedIn avec des visuels et des textes adaptés à chaque plateforme. Planifiez vos publications et laissez l'IA optimiser les horaires d'envoi selon l'engagement de votre audience." },
      { type: "heading", text: "5. A/B testing permanent" },
      { type: "paragraph", text: "L'IA teste en continu différentes versions de vos pages, emails et annonces pour identifier ce qui fonctionne le mieux. Les campagnes s'améliorent automatiquement au fil du temps sans intervention manuelle." },
      { type: "paragraph", text: "Avec BizFactory, le marketing assisté par IA n'est pas un luxe réservé aux grandes entreprises. C'est un outil accessible à tous, intégré directement dans votre tableau de bord." },
    ],
  },
  {
    id: "4", slug: "credits-ai-comment-optimiser",
    title: "Comment optimiser vos crédits AI pour maximiser votre ROI",
    date: "20 Avril 2026", readTime: "3 min", category: "Astuces",
    author: "Équipe BizFactory",
    content: [
      { type: "paragraph", text: "Les crédits AI sont une ressource précieuse dans BizFactory. Que vous soyez sur le plan Starter avec 10 crédits par mois ou Pro avec 50 crédits, chaque crédit compte. Voici comment les utiliser stratégiquement." },
      { type: "heading", text: "Priorisez la création de contenu" },
      { type: "paragraph", text: "Utilisez vos crédits AI en priorité pour générer des descriptions de produits optimisées SEO. C'est l'utilisation la plus rentable : des descriptions bien rédigées augmentent directement vos ventes et votre référencement." },
      { type: "heading", text: "Planifiez vos générations" },
      { type: "paragraph", text: "Au lieu de générer du contenu au fil de l'eau, planifiez des sessions de création. Générez tout le contenu d'une nouvelle collection en une fois. BizFactory optimise l'utilisation des crédits lors des sessions groupées." },
      { type: "heading", text: "Réutilisez et adaptez" },
      { type: "paragraph", text: "Une description générée peut être réutilisée sur plusieurs plateformes. Adaptez-la pour vos réseaux sociaux, votre newsletter, votre catalogue. Ne gaspillez pas de crédits à générer du contenu similaire." },
      { type: "heading", text: "Surveillez votre consommation" },
      { type: "paragraph", text: "Le tableau de bord BizFactory vous montre en temps réel votre consommation de crédits. Fixez-vous des limites hebdomadaires pour éviter les mauvaises surprises en fin de mois." },
      { type: "paragraph", text: "En suivant ces conseils, vous pourrez multiplier l'impact de chaque crédit AI et maximiser le retour sur investissement de votre abonnement BizFactory." },
    ],
  },
  {
    id: "5", slug: "comparatif-plans-bizfactory",
    title: "Quel plan BizFactory choisir ? Comparatif complet 2026",
    date: "15 Avril 2026", readTime: "7 min", category: "Guide",
    author: "Thomas Dubois",
    content: [
      { type: "paragraph", text: "BizFactory propose quatre plans pour s'adapter à tous les besoins, du débutant à l'entreprise. Ce guide détaillé vous aide à choisir celui qui correspond à votre situation." },
      { type: "heading", text: "Plan Free — Pour découvrir" },
      { type: "paragraph", text: "Le plan Free est parfait pour explorer les capacités de BizFactory sans engagement. Vous obtenez 1 boutique, 3 crédits AI (one-time), des analytics basiques et des produits standards en quantité limitée. Idéal pour tester la plateforme et voir si elle répond à vos besoins." },
      { type: "heading", text: "Plan Starter — 29 €/mois" },
      { type: "paragraph", text: "Le choix idéal pour les entrepreneurs qui débutent. Vous profitez d'1 boutique, 10 crédits AI par mois, des analytics avancés, et la possibilité d'utiliser les packs de produits. Les fonctionnalités marketing et les coupons de réduction sont inclus. Le rapport qualité-prix est excellent pour démarrer sérieusement." },
      { type: "heading", text: "Plan Pro — 79 €/mois" },
      { type: "paragraph", text: "La solution pour les business en croissance. Jusqu'à 3 boutiques, 50 crédits AI par mois, domaine personnalisé, accès à tous les packs, support prioritaire. Toutes les fonctionnalités avancées sont débloquées : marketing automation, analytics temps réel, tests A/B. Le plan le plus populaire pour une raison : il offre le meilleur équilibre fonctionnalités/prix." },
      { type: "heading", text: "Plan Enterprise — 199 €/mois" },
      { type: "paragraph", text: "La solution complète pour les entreprises et les agences. Boutiques illimitées, crédits AI illimités, white-label, API access, SLA garanti, et un manager dédié. Toutes les fonctionnalités sont activées sans exception. Parfait pour les gros volumes et les projets sur mesure." },
      { type: "heading", text: "Quel plan choisir ?" },
      { type: "paragraph", text: "Commencez par le plan Starter et montez en gamme quand votre activité le justifie. La migration est instantanée et vous conservez toutes vos données. Si vous hésitez entre deux plans, choisissez le supérieur : le coût supplémentaire est rapidement compensé par les fonctionnalités additionnelles." },
    ],
  },
  {
    id: "6", slug: "gerer-plusieurs-boutiques-ecommerce",
    title: "Gérer plusieurs boutiques e-commerce : mode d'emploi",
    date: "8 Avril 2026", readTime: "4 min", category: "Guide",
    author: "Équipe BizFactory",
    content: [
      { type: "paragraph", text: "Gérer plusieurs boutiques e-commerce peut sembler complexe, mais BizFactory simplifie considérablement la tâche. Que vous ayez 3 boutiques (plan Pro) ou un nombre illimité (Enterprise), voici comment optimiser votre gestion multi-boutique." },
      { type: "heading", text: "Un tableau de bord centralisé" },
      { type: "paragraph", text: "BizFactory vous offre une vue d'ensemble de toutes vos boutiques depuis un tableau de bord unique. Vous pouvez basculer instantanément d'une boutique à l'autre, comparer leurs performances et gérer les commandes sans vous déconnecter." },
      { type: "heading", text: "Produits et stocks mutualisés" },
      { type: "paragraph", text: "Utilisez le même catalogue de produits sur plusieurs boutiques avec des prix et des présentations différentes. L'IA vous aide à adapter les descriptions et le positionnement de chaque produit selon la niche de chaque boutique." },
      { type: "heading", text: "Analytics comparatifs" },
      { type: "paragraph", text: "Comparez les performances de vos boutiques côte à côte : chiffre d'affaires, taux de conversion, panier moyen, produits les plus vendus. Identifiez rapidement les boutiques qui performent et celles qui nécessitent des ajustements." },
      { type: "heading", text: "Marketing cross-boutiques" },
      { type: "paragraph", text: "Créez des campagnes marketing qui s'appliquent à plusieurs boutiques simultanément. Segmentez votre audience par boutique et adaptez vos messages. L'IA optimise chaque campagne en fonction des spécificités de chaque boutique." },
      { type: "paragraph", text: "Avec BizFactory, la gestion multi-boutique devient un jeu d'enfant. Fini les tableaux de bord multiples et les connexions répétées. Tout est centralisé, intelligent et automatisé." },
    ],
  },
];

export default function BlogPost() {
  const { slug } = useParams();
  const article = articles.find((a) => a.slug === slug);

  if (!article) {
    return (
      <div className="min-h-screen bg-black">
        <Navbar />
        <div className="flex flex-col items-center justify-center pt-40 pb-20 px-4">
          <h1 className="font-grotesk text-3xl font-bold text-foreground mb-4">Article introuvable</h1>
          <p className="text-foreground/50 mb-6">Cet article n'existe pas ou a été supprimé.</p>
          <Link to="/blog"><Button>Retour au blog</Button></Link>
        </div>
        <Footer />
      </div>
    );
  }

  const related = articles.filter((a) => a.category === article.category && a.id !== article.id).slice(0, 3);

  return (
    <div className="min-h-screen bg-black">
      <ReadingProgress />
      <Navbar />
      <div className="relative pt-32 pb-20 px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 left-20 w-72 h-72 bg-foreground/5 rounded-full blur-[128px] animate-pulse" />
          <div className="absolute bottom-20 right-20 w-96 h-96 bg-foreground/[0.03] rounded-full blur-[128px] animate-pulse delay-700" />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto">
          <Link to="/blog" className="inline-flex items-center gap-2 text-sm text-foreground/60 hover:text-foreground mb-8 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Retour au blog
          </Link>

          <m.article initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-3 mb-4">
              <Badge variant="outline" className="text-xs">{article.category}</Badge>
              <div className="flex items-center gap-1 text-xs text-foreground/50">
                <Clock className="w-3.5 h-3.5" /> {article.readTime}
              </div>
            </div>

            <h1 className="font-grotesk text-3xl md:text-4xl font-bold text-foreground mb-6 leading-tight">
              {article.title}
            </h1>

            <div className="flex items-center gap-4 text-sm text-foreground/60 mb-10 pb-8 border-b border-foreground/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center text-xs font-bold text-foreground">
                  {article.author.charAt(0)}
                </div>
                <span>{article.author}</span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" /> {article.date}
              </div>
            </div>

            <div className="prose prose-invert max-w-none space-y-5">
              {article.content.map((block, i) => (
                block.type === "heading" ? (
                  <h2 key={i} className="font-grotesk text-xl md:text-2xl font-bold text-foreground mt-10 mb-4">{block.text}</h2>
                ) : (
                  <p key={i} className="text-foreground/70 leading-relaxed text-base">{block.text}</p>
                )
              ))}
            </div>
          </m.article>

          {related.length > 0 && (
            <div className="mt-16 pt-10 border-t border-foreground/10">
              <h3 className="font-grotesk text-xl font-bold text-foreground mb-6">Articles similaires</h3>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {related.map((r) => (
                  <Link
                    key={r.id}
                    to={`/blog/${r.slug}`}
                    className="glass rounded-xl p-4 hover:bg-foreground/[0.05] transition-colors group"
                  >
                    <Badge variant="outline" className="text-[10px] px-2 py-0.5 mb-2">{r.category}</Badge>
                    <h4 className="font-grotesk font-semibold text-sm text-foreground mb-1 group-hover:text-sky-300 transition-colors">{r.title}</h4>
                    <p className="text-xs text-foreground/60 line-clamp-2">{r.content.find((c: any) => c.type === "paragraph")?.text}</p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
