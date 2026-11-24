import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Navbar } from "../components/Navbar";
import { SEOHead } from "../components/SEOHead";
import { useAuth } from "../context/AuthContext";
import { useTranslation } from "../lib/i18n";
import { SUBSCRIPTION_PLANS } from "../lib/plans";
import { EARLY_ACCESS_STATUS_EVENT, hasEarlyAccess, planPriceFor } from "../lib/earlyAccess";
import { formatPrice } from "../lib/utils";
import "./LandingPremium.css";

type T = (key: string, params?: Record<string, string | number>) => string;

/* ------------------------------------------------------------------ */
/* Données statiques de la démo (textes résolus via t())               */
/* ------------------------------------------------------------------ */

/** Boutique publique de démonstration, créée dans la base Supabase. */
const DEMO_STORE_PATH = "/store/00000000-0000-4000-8000-000000000010";

/** Packs mis en avant sur la landing (mêmes ids que /plan-checkout/:planId) */
const PACK_IDS = ["starter", "pro", "enterprise"];
const DEMO_STEP_COUNT = 6;

const FEATURE_ARTS = ["product", "orders", "bars", "team", "domain", "spread"] as const;

/** [icône, titre de l'étape, statut, titre produit, description, tag] */
const demoSteps = (t: T): [string, string, string, string, string, string][] =>
  Array.from({ length: DEMO_STEP_COUNT }, (_, index) => [
    ["▧", "✎", "✧", "▦", "¤", "↗"][index],
    t(`lp.step.${index}.title`),
    t(`lp.step.${index}.status`),
    t(`lp.step.${index}.product`),
    t(`lp.step.${index}.desc`),
    t(`lp.step.${index}.tag`),
  ]);

const biziaSkills = (t: T): [string, string, string][] =>
  Array.from({ length: 6 }, (_, index) => [
    ["✎", "▧", "↗", "▤", "◎", "☏"][index],
    t(`lp.bizia.skill_${index}`),
    t(`lp.bizia.q_${index}`),
  ]);

const waBubbles = (t: T): { text: string; foot?: string; other?: boolean }[] => [
  { text: t("lp.wa.bubble_0"), foot: "14:32 ✓✓" },
  { text: t("lp.wa.bubble_1"), other: true },
  { text: t("lp.wa.bubble_2"), foot: "14:33 ✓✓" },
  { text: t("lp.wa.bubble_3"), other: true },
];

const features = (t: T) =>
  FEATURE_ARTS.map((art, index) => ({
    art,
    title: t(`lp.feature.${index}.title`),
    desc: t(`lp.feature.${index}.desc`),
  }));

const faq = (t: T): [string, string][] =>
  Array.from({ length: 6 }, (_, index) => [
    t(`lp.faq.${index}_q`),
    t(`lp.faq.${index}_a`),
  ]);

const packCopy = (t: T): Record<string, { desc: string; features: string[] }> => ({
  starter: {
    desc: t("lp.packs.starter_desc"),
    features: Array.from({ length: 4 }, (_, index) => t(`lp.packs.starter_${index}`)),
  },
  pro: {
    desc: t("lp.packs.pro_desc"),
    features: Array.from({ length: 5 }, (_, index) => t(`lp.packs.pro_${index}`)),
  },
  enterprise: {
    desc: t("lp.packs.enterprise_desc"),
    features: Array.from({ length: 4 }, (_, index) => t(`lp.packs.enterprise_${index}`)),
  },
});

const waFeatures = (t: T): [string, string][] =>
  Array.from({ length: 4 }, (_, index) => [
    t(`lp.wa.f_${index}_title`),
    t(`lp.wa.f_${index}_desc`),
  ]);

const ecoItems = (t: T): [string, string, string, string][] =>
  Array.from({ length: 3 }, (_, index) => [
    t(`lp.eco.${index}_title`),
    t(`lp.eco.${index}_desc`),
    t(`lp.eco.${index}_link`),
    ["#fonctionnalites", "#bizia", "#monde"][index],
  ]);

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

/**
 * Choisit la réponse démo selon la question. Les mots-clés couvrent les six
 * langues du sélecteur ; le texte affiché vient toujours du dictionnaire.
 */
const biziaReplyKey = (question: string): string => {
  const q = question.toLowerCase();
  if (/produit|fiche|product|produkt|prodotto|producto|artículo|artikel|anúncio/.test(q))
    return "lp.bizia.reply_product";
  if (/vente|chiffre|sale|revenue|umsatz|ventas|vendite|vendas/.test(q))
    return "lp.bizia.reply_sales";
  if (/commande|order|bestellung|pedido|ordine/.test(q))
    return "lp.bizia.reply_orders";
  if (/international|monde|march|world|market|markt|mercado|mondo/.test(q))
    return "lp.bizia.reply_international";
  if (/visuel|image|photo|visual|bild|imagen|immagine|imagem|foto/.test(q))
    return "lp.bizia.reply_visuals";
  return "lp.bizia.reply_default";
};

type ChatMessage = {
  id: number;
  role: "user" | "bizia";
  /** Clé i18n rendue comme texte brut (enfant React). */
  textKey?: string;
  /** Clé i18n dont la traduction contient <strong> / <br>. */
  htmlKey?: string;
  /** Texte saisi par l'utilisateur, déjà échappé avant stockage. */
  text?: string;
};

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function LandingPremium() {
  const navigate = useNavigate();
  const { t, lang } = useTranslation();
  const { user: authUser } = useAuth();
  const [, setStatusVersion] = useState(0);
  const earlyAccessActive = hasEarlyAccess(authUser?.id);

  // Le tarif affiché suit la source de vérité serveur, y compris après un
  // paiement confirmé ou un retour Stripe pendant cette session.
  useEffect(() => {
    const sync = () => setStatusVersion((value) => value + 1);
    window.addEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
    return () => window.removeEventListener(EARLY_ACCESS_STATUS_EVENT, sync);
  }, []);

  const rootRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const chatIdRef = useRef(3);
  const replyTimerRef = useRef<number | null>(null);

  const [demoIndex, setDemoIndex] = useState(0);
  const [demoPlaying, setDemoPlaying] = useState(false);

  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 1, role: "user", textKey: "lp.bizia.hello_user" },
    { id: 2, role: "bizia", htmlKey: "lp.bizia.hello_reply" },
  ]);
  const [pending, setPending] = useState(false);
  const [chatInput, setChatInput] = useState("");

  const [waRun, setWaRun] = useState(0);

  /* ---------- barre de progression ---------- */
  useEffect(() => {
    const onScroll = () => {
      const el = progressRef.current;
      if (!el) return;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = total > 0 ? (window.scrollY / total) * 100 : 0;
      el.style.width = `${Math.min(100, Math.max(0, ratio))}%`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* ---------- apparitions au scroll ---------- */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(".reveal"));
    if (!targets.length) return;

    if (typeof IntersectionObserver === "undefined") {
      targets.forEach((el) => el.classList.add("visible"));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  /* ---------- démo produit ---------- */
  useEffect(() => {
    if (!demoPlaying) return;
    if (demoIndex >= DEMO_STEP_COUNT - 1) {
      setDemoPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setDemoIndex((i) => Math.min(i + 1, DEMO_STEP_COUNT - 1));
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [demoPlaying, demoIndex]);

  const toggleDemo = () => {
    if (demoPlaying) {
      setDemoPlaying(false);
      return;
    }
    setDemoIndex(0);
    setDemoPlaying(true);
  };

  /* ---------- chat Bizia ---------- */
  useEffect(() => {
    const body = chatBodyRef.current;
    if (body) body.scrollTop = body.scrollHeight;
  }, [messages, pending]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  const askBizia = (question: string) => {
    const text = question.trim();
    if (!text || pending) return;

    setPending(true);
    const userId = chatIdRef.current++;
    const replyId = chatIdRef.current++;
    setMessages((prev) => [
      ...prev,
      { id: userId, role: "user", text },
      { id: replyId, role: "bizia", textKey: "lp.bizia.thinking" },
    ]);

    replyTimerRef.current = window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === replyId
            ? { ...m, textKey: undefined, htmlKey: biziaReplyKey(text) }
            : m,
        ),
      );
      setPending(false);
      replyTimerRef.current = null;
    }, 650);
  };

  const handleChatSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = chatInput.trim();
    if (!value) return;
    setChatInput("");
    askBizia(value);
  };

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });

  const steps = demoSteps(t);
  const skills = biziaSkills(t);
  const bubbles = waBubbles(t);
  const waFeatureItems = waFeatures(t);
  const ecoCardItems = ecoItems(t);
  const featureItems = features(t);
  const faqItems = faq(t);
  const packsCopy = packCopy(t);
  const packs = SUBSCRIPTION_PLANS.filter((plan) => PACK_IDS.includes(plan.id));
  const step = steps[demoIndex];

  return (
    <>
      <SEOHead
        title={t("lp.seo.title")}
        description={t("lp.seo.desc")}
        url={import.meta.env.VITE_SITE_URL || (typeof window !== "undefined" ? `${window.location.origin}/` : "")}
      />
      <Navbar />

      <div className="bf-lp" ref={rootRef}>
        <div className="progress" ref={progressRef} aria-hidden="true" />

        <main>
          {/* ---------------------------------------------------------- */}
          {/* Hero                                                       */}
          {/* ---------------------------------------------------------- */}
          <header className="hero wrap">
            <div className="pill">
              ✦ {t("lp.hero.pill")} <b>{t("lp.hero.pill_bold")}</b>
            </div>

            <h1>
              {t("lp.hero.title_1")}
              <span className="subline">
                <span className="purple">{t("lp.hero.title_2")}</span>
              </span>
            </h1>

            <p>{t("lp.hero.subtitle")}</p>

            <div className="actions">
              <Link to="/register?next=%2Fmy-store" className="btn">
                {t("lp.hero.cta_create")} <span>↗</span>
              </Link>
              <Link to={DEMO_STORE_PATH} className="btn secondary">
                ▷ {t("lp.hero.cta_demo")}
              </Link>
            </div>

            <div className="micro">
              <span>{t("lp.hero.micro_0")}</span>
              <span>{t("lp.hero.micro_1")}</span>
              <span>{t("lp.hero.micro_2")}</span>
            </div>

            {/* Carte commerciale remontée sur mobile : article, prix et marge
                estimée visibles dès le premier écran, sans dérouler la démo. */}
            <div
              className="mobile-proof"
              role="img"
              aria-label={`${t("lp.hero.shop_product")} — ${t("lp.hero.shop_price")} — ${t("lp.hero.shop_margin")}`}
            >
              <img
                src="https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=600&q=80"
                alt={t("lp.hero.shop_alt")}
              />
              <div className="mobile-proof-info">
                <span className="mobile-proof-state">{t("lp.hero.shop_state")}</span>
                <strong>{t("lp.hero.shop_product")}</strong>
                <span className="mobile-proof-price">{t("lp.hero.shop_price")}</span>
                <span className="mobile-proof-margin">{t("lp.hero.shop_margin")}</span>
              </div>
            </div>

            <div className="stage">
              <div className="stagehead">
                <div>
                  <div className="small">{t("lp.hero.stage_label")}</div>
                  <h3>{t("lp.hero.stage_title")}</h3>
                </div>
                <div className="live">{t("lp.hero.stage_badge")}</div>
              </div>

              <div className="shopdemo">
                <div className="shopdemo-phone">
                  <div className="shopdemo-bar">
                    ▧ {t("lp.hero.shop_bar")} <span>{t("lp.hero.shop_bar_demo")}</span>
                  </div>
                  <div className="shopdemo-card">
                    <img
                      src="https://images.unsplash.com/photo-1544022613-e87ca75a784a?w=600&q=80"
                      alt={t("lp.hero.shop_alt")}
                    />
                    <div className="shopdemo-info">
                      <span className="shopdemo-state">{t("lp.hero.shop_state")}</span>
                      <strong>{t("lp.hero.shop_product")}</strong>
                      <span className="shopdemo-price">{t("lp.hero.shop_price")}</span>
                    </div>
                  </div>
                  <Link to={DEMO_STORE_PATH} className="shopdemo-link">
                    {t("lp.hero.shop_link")}
                  </Link>
                </div>

                <div className="shopdemo-path">
                  <p className="small">{t("lp.hero.path_label")}</p>
                  <div className="shopdemo-steps">
                    <div><b>1</b><span>{t("lp.hero.path_0")}</span></div>
                    <div><b>2</b><span>{t("lp.hero.path_1")}</span></div>
                    <div><b>3</b><span dangerouslySetInnerHTML={{ __html: t("lp.hero.path_2") }} /></div>
                  </div>
                  <p className="shopdemo-note">{t("lp.hero.note")}</p>
                </div>
              </div>

              <div className="toast">
                <span className="check">✓</span>
                <span className="tiny">{t("lp.hero.toast_demo")}</span>
                <strong>{t("lp.hero.toast_title")}</strong>
                <span className="tiny">{t("lp.hero.toast_desc")}</span>
              </div>
            </div>

            <div className="truststrip">
              <span>✦ {t("lp.hero.trust_0")}</span>
              <span>◫ {t("lp.hero.trust_1")}</span>
              <span>◎ {t("lp.hero.trust_2")}</span>
              <span>✧ {t("lp.hero.trust_3")}</span>
            </div>
          </header>

          {/* ---------------------------------------------------------- */}
          {/* Fonctionnalités                                            */}
          {/* ---------------------------------------------------------- */}
          <section id="fonctionnalites" className="wrap reveal">
            <div className="sectionhead">
              <span className="eyebrow">{t("lp.features.eyebrow")}</span>
              <h2>
                {t("lp.features.title_1")}
                <br />
                <span className="purple">{t("lp.features.title_2")}</span>
              </h2>
              <p>
                {t("lp.features.desc_1")}
                <br />
                {t("lp.features.desc_2")}
              </p>
            </div>

            <div className="features">
              {featureItems.map((feature) => (
                <article className="feature" key={feature.title}>
                  {feature.art === "product" && (
                    <div className="mini productmini">
                      <div>🧴</div>
                      <div>🎧</div>
                      <div>👟</div>
                    </div>
                  )}

                  {feature.art === "orders" && (
                    <div className="mini">
                      <div className="orderlist">
                        <div>
                          <span>● Emma · Paris</span>
                          <span className="tag">{t("lp.feature.status_0")}</span>
                        </div>
                        <div>
                          <span>● Alex · Montréal</span>
                          <span className="tag">{t("lp.feature.status_1")}</span>
                        </div>
                        <div>
                          <span>● Awa · Dakar</span>
                          <span className="tag">{t("lp.feature.status_2")}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {feature.art === "bars" && (
                    <div className="mini bars">
                      <i style={{ height: "25%" }} />
                      <i style={{ height: "44%" }} />
                      <i style={{ height: "35%" }} />
                      <i style={{ height: "68%" }} />
                      <i style={{ height: "58%" }} />
                      <i style={{ height: "90%" }} />
                    </div>
                  )}

                  {feature.art === "team" && (
                    <div className="mini">
                      <span className="avatar">TH</span>
                      <span className="avatar" style={{ background: "#d3e8f8", color: "#2c6690" }}>
                        AL
                      </span>
                      <span className="avatar" style={{ background: "#f8ddcf", color: "#a46546" }}>
                        AW
                      </span>
                      <span className="avatar" style={{ background: "var(--bf-paper)" }}>
                        +
                      </span>
                    </div>
                  )}

                  {feature.art === "domain" && (
                    <div className="mini">
                      <div className="domain">
                        ◎ &nbsp; www.votremarque.com &nbsp; <span style={{ color: "#2ba978" }}>✓</span>
                      </div>
                    </div>
                  )}

                  {feature.art === "spread" && (
                    <div className="mini">
                      <div className="spread">
                        <span>{t("lp.feature.col_0")}</span>
                        <span>{t("lp.feature.col_1")}</span>
                        <span>{t("lp.feature.col_2")}</span>
                        <span>Emma</span>
                        <span>Paris</span>
                        <span>49 €</span>
                      </div>
                    </div>
                  )}

                  <h3>{feature.title}</h3>
                  <p>{feature.desc}</p>
                </article>
              ))}
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* Démo produit                                               */}
          {/* ---------------------------------------------------------- */}
          <section id="demo" className="wrap reveal">
            <div className="ghosttitle">{t("lp.demo.ghost")}</div>
            <div className="panel">
              <div className="split">
                <div>
                  <span className="eyebrow">{t("lp.demo.eyebrow")}</span>
                  <h2>
                    {t("lp.demo.title_1")}
                    <br />
                    <span className="purple">{t("lp.demo.title_2")}</span>
                  </h2>
                  <p>{t("lp.demo.desc")}</p>
                  <span className="localnote">{t("lp.demo.localnote")}</span>
                </div>

                <div className="demo-preview">
                  <div className="browserbar">
                    <i />
                    <i />
                    <i />
                    <span>atelier-demo.bizfactory</span>✦
                  </div>
                  <div className="demo-product">
                    <div
                      className="product-art"
                      style={
                        demoIndex >= 2
                          ? { background: "radial-gradient(circle,#f5e5ff,#c995ef)" }
                          : undefined
                      }
                    >
                      🎧
                    </div>
                    <div>
                      <span className="eyebrow" style={{ fontSize: 8 }}>
                        ATELIER SOUND
                      </span>
                      <h4>{step[3]}</h4>
                      <p>{step[4]}</p>
                      <b>{demoIndex >= 4 ? t("lp.demo.price") : t("lp.demo.price_placeholder")}</b>
                      <span className="tag">{step[5]}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="steps">
                {steps.map((item, index) => (
                  <button
                    key={item[1]}
                    type="button"
                    className={`step${demoIndex === index ? " active" : ""}`}
                    aria-pressed={demoIndex === index}
                    onClick={() => {
                      setDemoPlaying(false);
                      setDemoIndex(index);
                    }}
                  >
                    <i>{item[0]}</i>
                    {item[1]}
                  </button>
                ))}
              </div>

              <div className="demostatus" aria-live="polite">
                {`${demoIndex + 1}/${DEMO_STEP_COUNT} · ${step[2]}`}
              </div>

              <div style={{ textAlign: "center" }}>
                <button type="button" className="btn" onClick={toggleDemo}>
                  {demoPlaying
                    ? t("lp.demo.cta_pause")
                    : demoIndex > 0
                      ? t("lp.demo.cta_replay")
                      : t("lp.demo.cta_start")}
                </button>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* Bizia                                                      */}
          {/* ---------------------------------------------------------- */}
          <section id="bizia" className="wrap reveal">
            <div className="ghosttitle">{t("lp.bizia.ghost")}</div>
            <div className="panel split">
              <div>
                <span className="eyebrow">{t("lp.bizia.eyebrow")}</span>
                <h2>
                  {t("lp.bizia.title_1")} <span className="purple">Bizia.</span>
                  <br />
                  {t("lp.bizia.title_2")}
                </h2>
                <p>{t("lp.bizia.desc")}</p>

                <div className="skillgrid">
                  {skills.map(([icon, label, question]) => (
                    <button
                      key={label}
                      type="button"
                      className="skill"
                      onClick={() => askBizia(question)}
                    >
                      <b>{icon}</b>
                      {label}
                    </button>
                  ))}
                </div>

                <a href="#chatinput" className="btn">
                  {t("lp.bizia.cta")} <span>↗</span>
                </a>
              </div>

              <div>
                <div className="chatwindow">
                  <div className="chatheader">
                    <div className="orb">✦</div>
                    <div>
                      <b>Bizia</b>
                      <div className="online">{t("lp.bizia.online")}</div>
                    </div>
                    <span style={{ marginLeft: "auto", color: "var(--bf-muted)" }}>✧</span>
                  </div>

                  <div className="chatbody" ref={chatBodyRef} aria-live="polite">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`bubble${message.role === "bizia" ? " reply" : ""}`}
                      >
                        {message.htmlKey ? (
                          <span dangerouslySetInnerHTML={{ __html: t(message.htmlKey) }} />
                        ) : message.textKey ? (
                          t(message.textKey)
                        ) : (
                          message.text
                        )}
                      </div>
                    ))}
                  </div>

                  <form className="chatinput" onSubmit={handleChatSubmit}>
                    <input
                      id="chatinput"
                      aria-label={t("lp.bizia.input_aria")}
                      placeholder={t("lp.bizia.input_placeholder")}
                      maxLength={500}
                      value={chatInput}
                      onChange={(event) => setChatInput(event.target.value)}
                    />
                    <button type="submit" aria-label={t("lp.bizia.send_aria")} disabled={pending}>
                      ↑
                    </button>
                  </form>
                </div>
                <p className="disclaimer">{t("lp.bizia.disclaimer")}</p>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* WhatsApp                                                   */}
          {/* ---------------------------------------------------------- */}
          <section id="whatsapp" className="darksection">
            <div className="wrap">
              <div className="sectionhead reveal">
                <span className="eyebrow" style={{ color: "#c17df4" }}>
                  {t("lp.wa.eyebrow")}
                </span>
                <h2>
                  {t("lp.wa.title_1")}
                  <br />
                  <span className="purple">{t("lp.wa.title_2")}</span>
                </h2>
                <p>{t("lp.wa.desc")}</p>
              </div>

              <div className="split">
                <div className="phone reveal">
                  <div className="island" />
                  <div className="phonehead">
                    <span className="avatar">AS</span>
                    <div>
                      {t("lp.wa.phone_name")}
                      <small>{t("lp.wa.phone_subtitle")}</small>
                    </div>
                    <span style={{ marginLeft: "auto" }}>♧</span>
                  </div>

                  <Fragment key={waRun}>
                    {bubbles.map((bubble, index) => (
                      <div
                        key={index}
                        className={`phonebubble${bubble.other ? " other" : ""}`}
                        style={{ animationDelay: `${index * 0.45}s` }}
                      >
                        {bubble.text}
                        {bubble.foot && <div className="phonefoot">{bubble.foot}</div>}
                      </div>
                    ))}
                  </Fragment>
                </div>

                <div className="whatsfeatures reveal">
                  {waFeatureItems.map(([title, desc], index) => (
                    <article key={title}>
                      <span className="outlineicon">{["♧", "▤", "◷", "✓"][index]}</span>
                      <div>
                        <h3>{title}</h3>
                        <p>{desc}</p>
                      </div>
                    </article>
                  ))}

                  <button
                    type="button"
                    className="btn"
                    onClick={() => setWaRun((run) => run + 1)}
                  >
                    {t("lp.wa.replay")}
                  </button>
                  <span className="localnote" style={{ color: "#9287a5" }}>
                    {t("lp.wa.note")}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* International                                              */}
          {/* ---------------------------------------------------------- */}
          <section id="monde" className="wrap reveal">
            <div className="worldpanel">
              <div>
                <span className="eyebrow">{t("lp.world.eyebrow")}</span>
                <h2>
                  {t("lp.world.title_1")}
                  <br />
                  <span className="purple">{t("lp.world.title_2")}</span>
                </h2>
                <p style={{ color: "var(--bf-muted)", fontSize: 13 }}>{t("lp.world.desc")}</p>
                <div className="worldchips">
                  <span>{t("lp.world.chip_0")}</span>
                  <span>{t("lp.world.chip_1")}</span>
                  <span>{t("lp.world.chip_2")}</span>
                  <span>{t("lp.world.chip_3")}</span>
                </div>
                <p className="localnote">{t("lp.world.note")}</p>
              </div>

              <div className="globe">
                <div className="globerings" />
                <div className="globetext">biz.</div>
                <span className="country c1">🇫🇷 Paris · EUR</span>
                <span className="country c2">🇨🇦 Montréal · CAD</span>
                <span className="country c3">🇸🇳 Dakar · XOF</span>
                <span className="country c4">🇯🇵 Tokyo · JPY</span>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* Roadmap                                                    */}
          {/* ---------------------------------------------------------- */}
          <section className="wrap reveal">
            <div className="sectionhead">
              <span className="eyebrow">{t("lp.roadmap.eyebrow")}</span>
              <h2>
                {t("lp.roadmap.title")} <span className="purple">{t("lp.roadmap.title_accent")}</span>
              </h2>
              <p>{t("lp.roadmap.desc")}</p>
            </div>
            <div className="roadmap">
              {Array.from({ length: 2 }, (_, index) => (
                <article key={index}>
                  <span className="soon">{t("lp.roadmap.soon")}</span>
                  <h3>{t(`lp.roadmap.${index}_title`)}</h3>
                  <p>{t(`lp.roadmap.${index}_desc`)}</p>
                </article>
              ))}
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* Écosystème                                                 */}
          {/* ---------------------------------------------------------- */}
          <section className="wrap reveal">
            <div className="ghosttitle">{t("lp.eco.ghost")}</div>
            <div className="sectionhead">
              <span className="eyebrow">{t("lp.eco.eyebrow")}</span>
              <h2>
                {t("lp.eco.title_1")}<span className="purple">{t("lp.eco.title_2")}</span>
              </h2>
              <p>{t("lp.eco.desc")}</p>
            </div>
            <div className="ecosystem">
              {ecoCardItems.map(([title, desc, link, href], index) => (
                <article className="eco" key={title}>
                  <b className={index === 1 ? "purple" : undefined}>{title}</b>
                  <p>{desc}</p>
                  <a href={href}>{link}</a>
                </article>
              ))}
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* Packs / abonnements                                        */}
          {/* ---------------------------------------------------------- */}
          <section id="packs" className="wrap reveal">
            <div className="ghosttitle">{t("lp.packs.ghost")}</div>
            <div className="sectionhead">
              <span className="eyebrow">{t("lp.packs.eyebrow")}</span>
              <h2>
                {t("lp.packs.title_1")}<span className="purple">{t("lp.packs.title_2")}</span>
              </h2>
              <p>{t("lp.packs.desc")}</p>
            </div>

            <div className="packs">
              {packs.map((plan) => {
                const copy = packsCopy[plan.id];
                const planName = t(`lp.packs.name_${plan.id}`);
                return (
                  <article
                    key={plan.id}
                    className={`pack${plan.id === "pro" ? " is-highlight" : ""}`}
                  >
                    {plan.id === "pro" && <span className="packbadge">{t("lp.packs.badge")}</span>}
                    <h3 className="packname">{planName}</h3>
                    <p className="packprice">
                      {plan.monthly === 0
                        ? t("lp.packs.free_month")
                        : formatPrice(planPriceFor(plan.monthly, plan.yearly, false, earlyAccessActive))}
                      <small>{t("lp.packs.per_month")}</small>
                    </p>
                    <p className="packdesc">{copy?.desc ?? plan.desc}</p>
                    <ul className="packlist">
                      {(copy?.features ?? plan.features).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => navigate(`/plan-checkout/${plan.id}`)}
                    >
                      {plan.monthly === 0
                        ? t("lp.packs.cta_start")
                        : `${t("lp.packs.cta_choose")} ${planName}`}{" "}
                      <span>↗</span>
                    </button>
                  </article>
                );
              })}
            </div>

            <p className="packfoot">
              {t("lp.packs.foot")} <Link to="/pricing">{t("lp.packs.foot_link")}</Link>
            </p>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* FAQ                                                        */}
          {/* ---------------------------------------------------------- */}
          <section id="faq" className="wrap reveal">
            <div className="ghosttitle">{t("lp.faq.ghost")}</div>
            <div className="panel">
              <div className="sectionhead">
                <span className="eyebrow">{t("lp.faq.eyebrow")}</span>
                <h2>
                  {t("lp.faq.title_1")} <span className="purple">{t("lp.faq.title_2")}</span>
                </h2>
              </div>
              <div className="faqbox">
                {faqItems.map(([question, answer], index) => (
                  <details key={question} open={index === 0}>
                    <summary>{question}</summary>
                    <p>{answer}</p>
                  </details>
                ))}
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------- */}
          {/* CTA final                                                  */}
          {/* ---------------------------------------------------------- */}
          <div className="wrap">
            <section className="finalcta reveal">
              <span className="eyebrow" style={{ color: "#cf9df6" }}>
                {t("lp.final.eyebrow")}
              </span>
              <h2>
                {t("lp.final.title_1")}
                <br />
                {t("lp.final.title_2")}<span style={{ color: "#bc72f5" }}>{t("lp.final.title_3")}</span>
              </h2>
              <p>{t("lp.final.desc")}</p>
              <div className="actions">
                <Link to="/register?next=%2Fmy-store" className="btn">
                  {t("lp.final.cta_1")}
                </Link>
                <Link to={DEMO_STORE_PATH} className="btn secondary">
                  {t("lp.final.cta_2")}
                </Link>
              </div>
              <p style={{ fontSize: 10 }}>{t("lp.final.tagline")}</p>
            </section>
          </div>
        </main>

        {/* ------------------------------------------------------------ */}
        {/* Pied de page                                                 */}
        {/* ------------------------------------------------------------ */}
        <footer className="footer wrap">
          <div className="footgrid">
            <div>
              <Link className="brand" to="/">
                <span className="brandmark">b</span>BizFactory
              </Link>
              <p>
                {t("lp.footer.tagline_1")}
                <br />
                {t("lp.footer.tagline_2")}
              </p>
              <span className="localnote">{t("lp.footer.note")}</span>
            </div>

            <div>
              <h4>{t("lp.footer.col_product")}</h4>
              <a href="#fonctionnalites">{t("lp.footer.link_features")}</a>
              <a href="#demo">{t("lp.footer.link_demo")}</a>
              <a href="#bizia">{t("lp.footer.link_bizia")}</a>
              <a href="#whatsapp">{t("lp.footer.link_whatsapp")}</a>
            </div>

            <div>
              <h4>{t("lp.footer.col_activity")}</h4>
              <a href="#monde">{t("lp.footer.link_international")}</a>
              <a href="#fonctionnalites">{t("lp.footer.link_catalog")}</a>
              <a href="#demo">{t("lp.footer.link_assisted")}</a>
              <a href="#bizia">{t("lp.footer.link_ai")}</a>
            </div>

            <div>
              <h4>{t("lp.footer.col_start")}</h4>
              <a href="#faq">{t("lp.footer.link_faq")}</a>
              <Link to="/pricing">{t("lp.footer.link_pricing")}</Link>
              <Link to="/contact">{t("lp.footer.link_contact")}</Link>
              <Link to="/register?next=%2Fmy-store" className="footlink">
                {t("lp.final.cta_1")}
              </Link>
            </div>
          </div>

          <div className="footbottom">
            <span>{t("lp.footer.bottom_1")}</span>
            <span>{t("lp.footer.bottom_2", { lang: lang.toUpperCase() })}</span>
            <nav aria-label="Informations légales" className="footlegal">
              <Link to="/legal/mentions-legales">Mentions légales</Link>
              <Link to="/legal/confidentialite">Confidentialité</Link>
              <Link to="/legal/cgv">CGV</Link>
            </nav>
            <button type="button" className="backtop" onClick={scrollToTop}>
              {t("lp.footer.backtop")}
            </button>
          </div>
        </footer>
      </div>
    </>
  );
}
