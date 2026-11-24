import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // Helper de préchargement Vite : sans chunk dédié, Rolldown le rangeait
          // dans le chunk jspdf et forçait son téléchargement au démarrage.
          if (id.includes("vite/preload-helper") || id.includes("vite/modulepreload-polyfill")) return "vendor-runtime";
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom") || id.includes("node_modules/react-router")) return "vendor-react";
          if (id.includes("node_modules/framer-motion")) return "vendor-motion";
          if (id.includes("node_modules/lucide-react")) return "vendor-icons";
          // Recharts : laissé au regroupement naturel. Un chunk `vendor-charts`
          // explicitement nommé était préchargé au démarrage (~358 ko) alors que
          // les graphiques ne servent qu'aux pages lazy Overview/ResselOverview.
          if (id.includes("node_modules/@stripe")) return "vendor-stripe";
          if (id.includes("node_modules/openai")) return "vendor-openai";
          if (id.includes("node_modules/@supabase")) return "vendor-supabase";
          if (id.includes("node_modules/@tanstack/react-query")) return "vendor-query";
          if (id.includes("node_modules/monaco-editor") || id.includes("@monaco-editor")) return "vendor-monaco";
          // Bilans / exports : ces deux libs sont lourdes et n'arrivent que
          // depuis `src/lib/export.ts` (latches via les onglets admin/ressel).
          // Les isoler evite de les melanger a des composants UI dans un chunk
          // de ~700 ko et de les telecharger des l'ouverture du dashboard.
          // jspdf/xlsx : laissés au regroupement naturel de Rolldown. Les rules
          // explicites drainaient le helper de préchargement Vite dans le chunk
          // jspdf et forçaient son téléchargement au démarrage.
          // WebGL de la page d'attente : importé dynamiquement dans
          // LightStreakBackground, isolé pour rester en cache entre les builds.
          if (id.includes("node_modules/three")) return "vendor-three";
          // NOTE : ne pas regrouper tout `src/pages/dashboard/` (ni le launcher)
          // dans un seul chunk. Les pages sont importees via lazy() dans
          // App.tsx : forcer un chunk unique faisait telecharger ~2,3 Mo des la
          // premiere page dashboard. On laisse Rolldown creer un chunk par
          // route et extraire les modules partages dans des chunks communs.
        },
      },
    },
    cssMinify: true,
    sourcemap: false,
    target: "es2020",
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: false,
    env: {
      VITE_MOCK_MODE: "true",
      // Valeurs factices NON secrètes, injectées uniquement dans l'environnement
      // de test. `src/lib/supabase.ts` lève à l'import si ces clés sont absentes :
      // sans elles, la suite ne peut pas être reproductible depuis un checkout
      // propre (sans .env). URL = serveur local Supabase standard ; jamais un
      // domaine de production, jamais une vraie clé. Le parcours E2E protégé
      // utilise ses propres variables VITE_E2E_* et n'est pas affecté.
      VITE_SUPABASE_URL: "http://localhost:54321",
      VITE_SUPABASE_ANON_KEY: "test-anon-key-not-a-secret",
    },
  },
});
