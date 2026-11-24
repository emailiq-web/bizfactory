import { useEffect } from "react";
import { getSiteUrl } from "../lib/authConfig";

interface SEOProps {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  type?: string;
}

export function SEOHead({ title, description, image, url, type = "website" }: SEOProps) {
  useEffect(() => {
    const siteName = "BizFactory";
    const promise = "Une boutique prête à vendre en 5 minutes";
    const fullTitle = title ? `${title} | ${siteName}` : `${siteName} — ${promise}`;
    const desc = description || `Décrivez votre idée : ${siteName} génère votre boutique en ligne avec ses produits. ${promise}.`;
    const img = image || "/favicon.svg";
    const canonical = url || getSiteUrl();

    document.title = fullTitle;

    const setMeta = (name: string, content: string, property?: string) => {
      const key = property || name;
      document.querySelectorAll(`meta[${property ? "property" : "name"}="${key}"]`).forEach((el) => el.remove());
      const el = document.createElement("meta");
      if (property) el.setAttribute("property", property);
      else el.setAttribute("name", name);
      el.setAttribute("content", content);
      document.head.appendChild(el);
    };

    setMeta("description", desc);
    setMeta("og:title", fullTitle, "og:title");
    setMeta("og:description", desc, "og:description");
    setMeta("og:image", img, "og:image");
    setMeta("og:url", canonical, "og:url");
    setMeta("og:type", type, "og:type");
    setMeta("twitter:card", "summary_large_image", "twitter:card");
    setMeta("twitter:title", fullTitle, "twitter:title");
    setMeta("twitter:description", desc, "twitter:description");
    setMeta("twitter:image", img, "twitter:image");

    let canonicalEl = document.querySelector("link[rel='canonical']");
    if (!canonicalEl) {
      canonicalEl = document.createElement("link");
      canonicalEl.setAttribute("rel", "canonical");
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute("href", canonical);
  }, [title, description, image, url, type]);

  return null;
}
