import type { LauncherApp } from "./types"

export const LAUNCHER_APPS: LauncherApp[] = [
  {
    id: "bizfactory",
    title: "BizFactory",
    description:
      "Dashboard de gestion Vinted : génération de boutiques IA, gestion des stocks, orders, analytics, marketing & packs produits.",
    cover_url: "/launcher/covers/bizfactory-cover.png",
    background_url: "",
    version: "2.1.0",
    size_mb: 85,
    install_path: "C:/BizFactory/apps/bizfactory",
    exe_relative_path: "BizFactory.exe",
    plan_required: ["free", "starter", "pro", "enterprise"],
    features: [
      "Génération boutique IA",
      "Gestion stocks & produits",
      "Analytics & rapports",
      "Marketing automatisé",
      "Packs produits",
      "Multi-boutiques",
    ],
    screenshots: [],
  },
  {
    id: "ressel",
    title: "Ressel",
    description:
      "Dashboard revente professionnel : orders multi-plateformes, fournisseurs, expéditions, rentabilité, pricing dynamique & IA.",
    cover_url: "/launcher/covers/ressel-cover.png",
    background_url: "",
    version: "1.5.0",
    size_mb: 72,
    install_path: "C:/BizFactory/apps/ressel",
    exe_relative_path: "Ressel.exe",
    plan_required: ["ressel", "enterprise"],
    features: [
      "Orders multi-plateformes",
      "Gestion fournisseurs",
      "Expéditions & retours",
      "Pricing dynamique IA",
      "Analyses concurrents",
      "Prévisions stock",
    ],
    screenshots: [],
  },
]
