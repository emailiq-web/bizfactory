import type { AIResponse, BuilderMessage, AIProvider, ProviderInfo } from "../../types/builder";
import { SYSTEM_PROMPT } from "../../prompts/system";
import { isMockMode } from "../edge";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "";
const SUPABASE_URL = import.meta.env.VITE_API_URL || "";
const MODEL = import.meta.env.VITE_OPENAI_MODEL || "gpt-4o";
const MAX_RETRIES = 3;
const TIMEOUT_MS = 120000;

function getAuthToken(): string | null {
  try {
    const raw = localStorage.getItem("bf_auth");
    if (!raw) return null;
    const user = JSON.parse(raw);
    return user?.access_token || null;
  } catch {
    return null;
  }
}

function buildAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const token = getAuthToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  return headers;
}

function buildProductContext(productContext?: string): string {
  if (!productContext) return "";
  return `

IMPORTANT: L'utilisateur veut construire une boutique E-COMMERCE avec CES PRODUITS EXISTANTS. Vous DEVEZ utiliser ces données de produits exactes dans votre code généré.

PRODUITS À INCLURE DANS LA BOUTIQUE:
${productContext}

RÈGLES IMPORTANTES:
- Utilisez les données exactes (noms, prix, descriptions, catégories) pour chaque produit
- Utilisez les URLs d'images fournies si disponibles, sinon utilisez des placeholders gradient beaux
- Générez des données mock pour les autres éléments (images hero, témoignages, etc.)
- Mais utilisez les DONNÉES PRODUITS EXACTES fournies pour les listes de produits
`;
}

function buildThemeContext(themeContext?: string): string {
  if (!themeContext) return "";
  return `

CONFIGURATION THÈME:
${themeContext}

Utilisez ces couleurs, polices et préférences de style dans votre design.
`;
}

export async function getAvailableProviders(): Promise<{
  providers: ProviderInfo[];
  default: string | null;
}> {
  if (!BACKEND_URL) {
    return {
      providers: [
        { name: "openai", available: !isMockMode(), model: MODEL }
      ],
      default: "openai"
    };
  }

  try {
    const res = await fetch(`${BACKEND_URL}/builder/providers`, {
      method: "GET",
      headers: buildAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (e) {
    console.warn("[AI] Failed to fetch providers:", e);
  }

  return { providers: [], default: null };
}

export async function generateCode(
  messages: BuilderMessage[],
  productContext?: string,
  onStream?: (chunk: string) => void,
  themeContext?: string,
  options?: { provider?: AIProvider }
): Promise<AIResponse> {
  const lastUserMessage = [...messages].reverse().find(m => m.role === "user");
  const prompt = lastUserMessage?.text || messages.map(m => m.text).join("\n");

  if (BACKEND_URL) {
    try {
      const body: Record<string, unknown> = {
        prompt,
        productContext: productContext ? buildProductContext(productContext) : undefined,
        themeContext: themeContext ? buildThemeContext(themeContext) : undefined,
        provider: options?.provider,
      };

      const res = await fetch(`${BACKEND_URL}/builder/generate-code`, {
        method: "POST",
        headers: buildAuthHeaders(),
        body: JSON.stringify(body),
      });

      if (res.ok) {
        const data = await res.json();
        return validateResponse(data);
      }

      if (res.status === 401) {
        localStorage.removeItem("bf_auth");
        (globalThis as any).__currentUser = null;
        window.dispatchEvent(new CustomEvent("auth-cleared"));
        throw new Error("Session expirée. Veuillez vous reconnecter.");
      }

      const errorText = await res.text();
      throw new Error(`Backend API error ${res.status}: ${errorText.slice(0, 200)}`);
    } catch (e: any) {
      if (e.message.includes("Backend API error") || e.message.includes("Session")) throw e;
      console.warn("[AI] Backend generate-code failed, trying fallback...", e);
    }
  }

  if (SUPABASE_URL) {
    return generateViaSupabase(messages, productContext, onStream, themeContext);
  }

  return getMockResponse(messages, productContext, themeContext);
}

async function generateViaSupabase(
  messages: BuilderMessage[],
  productContext?: string,
  onStream?: (chunk: string) => void,
  themeContext?: string,
): Promise<AIResponse> {
  let systemContent = SYSTEM_PROMPT;

  if (productContext) {
    systemContent += buildProductContext(productContext);
  }

  if (themeContext) {
    systemContent += buildThemeContext(themeContext);
  }

  const trimmed = trimContext(messages);

  const apiMessages = [
    { role: "system" as const, content: systemContent },
    ...trimmed.map((m) => ({
      role: m.role === "assistant" ? "assistant" as const : "user" as const,
      content: m.text,
    })),
  ];

  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

      const res = await fetch(`${SUPABASE_URL}/ai-generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: MODEL,
          messages: apiMessages,
          stream: !!onStream,
          temperature: 0.2,
          max_tokens: 12000,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`API error ${res.status}: ${text}`);
      }

      let fullContent = "";

      if (onStream && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          fullContent += chunk;
          onStream(chunk);
        }
      } else {
        const json = await res.json();
        fullContent = json.content || json.choices?.[0]?.message?.content || "";
      }

      clearTimeout(timeoutId);

      if (!fullContent.trim()) {
        throw new Error("Empty response from AI");
      }

      const parsed = safeParseJSON(fullContent);
      return validateResponse(parsed);
    } catch (err: any) {
      lastError = err;
      if (err.name === "AbortError") {
        throw new Error("AI request timed out after 120s", { cause: err });
      }
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 1000 * attempt));
      }
    }
  }

  throw lastError || new Error("AI generation failed after retries");
}

function tokenEstimate(text: string): number {
  return Math.ceil(text.length / 4);
}

function trimContext(messages: BuilderMessage[], maxTokens = 12000): BuilderMessage[] {
  const result = [...messages];
  while (tokenEstimate(JSON.stringify(result)) > maxTokens && result.length > 3) {
    result.splice(1, 1);
  }
  return result;
}

function safeParseJSON(raw: string): AIResponse {
  let cleaned = raw.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/```(?:json)?\n?/g, "").trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const jsonMatch = cleaned.match(/\{[\s\S]*"files"[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        // Extrait partiel invalide : le SyntaxError détaillé est levé ci-dessous.
      }
    }
    throw new SyntaxError("AI returned invalid JSON. Raw (first 500 chars):\n" + cleaned.slice(0, 500));
  }
}

function validateResponse(resp: AIResponse): AIResponse {
  if (!resp.files || !Array.isArray(resp.files)) {
    throw new Error("AI response missing 'files' array");
  }
  for (const f of resp.files) {
    if (!f.path || typeof f.content !== "string") {
      throw new Error(`Invalid file entry: ${JSON.stringify(f).slice(0, 200)}`);
    }
  }
  return {
    files: resp.files,
    dependencies: Array.isArray(resp.dependencies) ? resp.dependencies : [],
    env: Array.isArray(resp.env) ? resp.env : [],
  };
}

function parseProductContextForMock(context: string): Array<{ name: string; price: string; description: string; category: string; image: string }> {
  const blocks = context.split(/PRODUCT \d+:/).filter(Boolean);
  return blocks.map((block) => {
    const get = (label: string) => {
      const m = block.match(new RegExp(`- ${label}:\\s*(.+)`));
      return m ? m[1].trim() : "";
    };
    return {
      name: get("Name"),
      price: get("Price").replace("$", ""),
      description: get("Description"),
      category: get("Category"),
      image: get("Image"),
    };
  }).filter((p) => p.name);
}

function getMockResponse(messages: BuilderMessage[], productContext?: string, _themeContext?: string): AIResponse {
  void _themeContext; // Paramètre conservé pour compatibilité d'appel ; le mock n'en dépend pas.
  const lastUser = [...messages].reverse().find((m) => m.role === "user")?.text || "";
  const type = productContext ? "ecommerce" : detectType(lastUser);

  if (productContext) {
    const products = parseProductContextForMock(productContext);

    if (products.length > 0) {
      const mock = MOCK_APPS.ecommerce || MOCK_APPS.landing;
      const result = JSON.parse(JSON.stringify(mock));
      const pageFile = result.files.find((f: any) => f.path === "src/app/page.tsx");
      if (pageFile) {
        const productsJS = products.map((p, i) =>
          `  { id: ${i + 1}, name: "${p.name}", price: ${p.price || 29.99}, category: "${p.category || "Featured"}", rating: 4.5, colors: 3, image: "${p.image || ""}" }`
        ).join(",\n");
        pageFile.content = pageFile.content.replace(
          /const PRODUCTS\s*=\s*\[[\s\S]*?\];/,
          `const PRODUCTS = [\n${productsJS}\n];`,
        );
      }
      return validateResponse(result);
    }
  }

  const mock = MOCK_APPS[type] || MOCK_APPS.landing;
  if (mock.files.length === 0) {
    return validateResponse(JSON.parse(JSON.stringify(MOCK_APPS.landing)));
  }
  return validateResponse(JSON.parse(JSON.stringify(mock)));
}

function detectType(prompt: string): string {
  const l = prompt.toLowerCase();
  if (l.includes("ecommerce") || l.includes("store") || l.includes("shop") || l.includes("boutique") || l.includes("sneaker") || l.includes("product") || l.includes("sell") || l.includes("cart")) return "ecommerce";
  if (l.includes("landing") || l.includes("hero") || l.includes("landing page")) return "landing";
  if (l.includes("dashboard") || l.includes("admin") || l.includes("analytics") || l.includes("stats")) return "dashboard";
  if (l.includes("saas") || l.includes("saas")) return "saas";
  return "landing";
}

const MOCK_APPS: Record<string, AIResponse> = {
  ecommerce: {
    files: [
      { path: "package.json", content: JSON.stringify({ name: "sneaker-store", version: "1.0.0", private: true, scripts: { dev: "next dev", build: "next build", start: "next start" }, dependencies: { next: "^14.2.5", react: "^19.2.5", "react-dom": "^19.2.5", "lucide-react": "^0.400.0", "tailwind-merge": "^2.3.0", "class-variance-authority": "^0.7.0", clsx: "^2.1.0" }, devDependencies: { typescript: "^5.4.0", "@types/node": "^20.0.0", "@types/react": "^18.3.0", "@types/react-dom": "^18.3.0", tailwindcss: "^3.4.0", postcss: "^8.4.0", autoprefixer: "^10.4.0" } }, null, 2) },
      { path: "src/app/globals.css", content: "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\n@layer base {\n  :root {\n    --background: 0 0% 3.9%;\n    --foreground: 0 0% 98%;\n    --card: 0 0% 7%;\n    --card-foreground: 0 0% 98%;\n    --primary: 239 84% 67%;\n    --primary-foreground: 0 0% 98%;\n    --secondary: 240 4% 16%;\n    --secondary-foreground: 0 0% 98%;\n    --muted: 0 0% 14.9%;\n    --muted-foreground: 0 0% 63.9%;\n    --accent: 0 0% 14.9%;\n    --accent-foreground: 0 0% 98%;\n    --border: 0 0% 14.9%;\n    --input: 0 0% 14.9%;\n    --ring: 239 84% 67%;\n  }\n}\n\n* {\n  border-color: hsl(var(--border));\n}\n\nbody {\n  background: hsl(var(--background));\n  color: hsl(var(--foreground));\n}" },
      { path: "src/app/layout.tsx", content: "import type { Metadata } from \"next\";\nimport { Inter } from \"next/font/google\";\nimport \"./globals.css\";\n\nconst inter = Inter({ subsets: [\"latin\"] });\n\nexport const metadata: Metadata = {\n  title: \"Sneaker Store\",\n  description: \"Premium sneakers collection\",\n};\n\nexport default function RootLayout({\n  children,\n}: {\n  children: React.ReactNode;\n}) {\n  return (\n    <html lang=\"en\">\n      <body className={inter.className}>{children}</body>\n    </html>\n  );\n}" },
      { path: "src/lib/utils.ts", content: "import { type ClassValue, clsx } from \"clsx\";\nimport { twMerge } from \"tailwind-merge\";\n\nexport function cn(...inputs: ClassValue[]) {\n  return twMerge(clsx(inputs));\n}" },
      { path: "src/app/page.tsx", content: "\"use client\";\n\nimport { useState } from \"react\";\nimport { ShoppingCart, Star, Truck, ShieldCheck, RotateCcw, Menu, X, Heart } from \"lucide-react\";\n\nconst PRODUCTS = [\n  { id: 1, name: \"Premium Product\", price: 49.99, category: \"Featured\", rating: 4.5, colors: 3, image: \"\" },\n];\n\nexport default function Home() {\n  const [quantity, setQuantity] = useState(1);\n  const [selectedColor, setSelectedColor] = useState(0);\n  const [cart, setCart] = useState<number[]>([]);\n  const [menuOpen, setMenuOpen] = useState(false);\n\n  const product = PRODUCTS[0];\n  const colors = [\"#6366f1\", \"#ef4444\", \"#10b981\", \"#f59e0b\"];\n\n  const addToCart = () => setCart([...cart, product.id]);\n  const inCart = cart.includes(product.id);\n\n  return (\n    <div className=\"min-h-screen bg-background text-foreground\">\n      <header className=\"border-b border-border sticky top-0 bg-background/80 backdrop-blur-lg z-50\">\n        <div className=\"max-w-7xl mx-auto px-4 py-3 flex items-center justify-between\">\n          <h1 className=\"text-xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent\">STORE</h1>\n          <div className=\"flex items-center gap-4\">\n            <button className=\"relative p-2 hover:bg-muted rounded-lg transition\">\n              <ShoppingCart className=\"w-5 h-5\" />\n              {cart.length > 0 && (\n                <span className=\"absolute -top-0.5 -right-0.5 w-4 h-4 bg-primary rounded-full text-[10px] flex items-center justify-center font-medium text-primary-foreground\">\n                  {cart.length}\n                </span>\n              )}\n            </button>\n          </div>\n        </div>\n      </header>\n      \n      <main className=\"max-w-7xl mx-auto px-4 py-12\">\n        <h1 className=\"text-4xl font-bold mb-8\">Welcome to our Store</h1>\n        <p className=\"text-foreground/60 mb-12\">Browse our premium collection of products.</p>\n        \n        <div className=\"grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6\">\n          {PRODUCTS.map((p) => (\n            <div key={p.id} className=\"rounded-xl border border-border overflow-hidden hover:shadow-lg transition-shadow\">\n              <div className=\"aspect-square bg-muted flex items-center justify-center\">\n                <ShoppingCart className=\"w-12 h-12 text-foreground/20\" />\n              </div>\n              <div className=\"p-4\">\n                <h3 className=\"font-semibold mb-1\">{p.name}</h3>\n                <p className=\"text-2xl font-bold text-primary mb-4\">${p.price}</p>\n                <button \n                  onClick={addToCart}\n                  className=\"w-full bg-primary text-primary-foreground py-2 rounded-lg hover:bg-primary/90 transition\"\n                >\n                  {inCart ? \"In Cart\" : \"Add to Cart\"}\n                </button>\n              </div>\n            </div>\n          ))}\n        </div>\n      </main>\n    </div>\n  );\n}" }, // design-qa: allow BUTTON_NO_ACTION — code généré dans un template, pas un contrôle de l'interface BizFactory
      { path: "tailwind.config.ts", content: "import type { Config } from \"tailwindcss\";\n\nconst config: Config = {\n  content: [\"./src/**/*.{ts,tsx}\"],\n  theme: {\n    extend: {\n      colors: {\n        background: \"hsl(var(--background))\",\n        foreground: \"hsl(var(--foreground))\",\n        card: { DEFAULT: \"hsl(var(--card))\", foreground: \"hsl(var(--card-foreground))\" },\n        primary: { DEFAULT: \"hsl(var(--primary))\", foreground: \"hsl(var(--primary-foreground))\" },\n        secondary: { DEFAULT: \"hsl(var(--secondary))\", foreground: \"hsl(var(--secondary-foreground))\" },\n        muted: { DEFAULT: \"hsl(var(--muted))\", foreground: \"hsl(var(--muted-foreground))\" },\n        accent: { DEFAULT: \"hsl(var(--accent))\", foreground: \"hsl(var(--accent-foreground))\" },\n        border: \"hsl(var(--border))\",\n        input: \"hsl(var(--input))\",\n        ring: \"hsl(var(--ring))\",\n      },\n    },\n  },\n  plugins: [],\n};\nexport default config;" },
      { path: "tsconfig.json", content: JSON.stringify({ compilerOptions: { target: "es5", lib: ["dom", "dom.iterable", "esnext"], allowJs: true, skipLibCheck: true, strict: true, noEmit: true, esModuleInterop: true, module: "esnext", moduleResolution: "bundler", resolveJsonModule: true, isolatedModules: true, jsx: "preserve", incremental: true, plugins: [{ name: "next" }], paths: { "@/*": ["./src/*"] } }, include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"], exclude: ["node_modules"] }, null, 2) },
      { path: "postcss.config.js", content: "module.exports = {\n  plugins: {\n    tailwindcss: {},\n    autoprefixer: {},\n  },\n};" },
      { path: "next.config.js", content: "/** @type {import('next').NextConfig} */\nconst nextConfig = {};\nmodule.exports = nextConfig;" },
    ],
    dependencies: ["next@14.2.5", "react@19.2.5", "react-dom@19.2.5", "lucide-react@^0.400.0", "tailwind-merge@^2.3.0", "class-variance-authority@^0.7.0", "clsx@^2.1.0"],
    env: [],
  },
  landing: {
    files: [
      { path: "package.json", content: JSON.stringify({ name: "landing-page", version: "1.0.0", private: true, scripts: { dev: "next dev", build: "next build" }, dependencies: { next: "^14.2.5", react: "^19.2.5", "react-dom": "^19.2.5", "lucide-react": "^0.400.0", "tailwind-merge": "^2.3.0", "class-variance-authority": "^0.7.0", clsx: "^2.1.0" }, devDependencies: { typescript: "^5.4.0", "@types/node": "^20.0.0", "@types/react": "^18.3.0", tailwindcss: "^3.4.0", postcss: "^8.4.0", autoprefixer: "^10.4.0" } }, null, 2) },
      { path: "src/app/globals.css", content: "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n\n@layer base {\n  :root {\n    --background: 0 0% 3.9%;\n    --foreground: 0 0% 98%;\n    --card: 0 0% 7%;\n    --primary: 239 84% 67%;\n    --secondary: 240 4% 16%;\n    --border: 0 0% 14.9%;\n    --muted: 0 0% 14.9%;\n    --muted-foreground: 0 0% 63.9%;\n  }\n}\nbody { background: hsl(var(--background)); color: hsl(var(--foreground)); }" },
      { path: "src/lib/utils.ts", content: 'import { clsx, type ClassValue } from "clsx";\nimport { twMerge } from "tailwind-merge";\nexport function cn(...inputs: ClassValue[]) { return twMerge(clsx(inputs)); }' },
    ],
    dependencies: ["next@14.2.5", "react@19.2.5", "react-dom@19.2.5", "lucide-react@^0.400.0", "tailwind-merge@^2.3.0", "class-variance-authority@^0.7.0", "clsx@^2.1.0"],
    env: [],
  },
  dashboard: {
    files: [
      { path: "package.json", content: JSON.stringify({ name: "admin-dashboard", version: "1.0.0", private: true, scripts: { dev: "next dev", build: "next build" }, dependencies: { next: "^14.2.5", react: "^19.2.5", "react-dom": "^19.2.5", "lucide-react": "^0.400.0", recharts: "^2.12.0", "tailwind-merge": "^2.3.0", "class-variance-authority": "^0.7.0", clsx: "^2.1.0" }, devDependencies: { typescript: "^5.4.0", "@types/node": "^20.0.0", "@types/react": "^18.3.0", tailwindcss: "^3.4.0", postcss: "^8.4.0", autoprefixer: "^10.4.0" } }, null, 2) },
      { path: "src/app/globals.css", content: "@tailwind base;\n@tailwind components;\n@tailwind utilities;\n@layer base { :root { --background: 0 0% 3.9%; --foreground: 0 0% 98%; --card: 0 0% 7%; --primary: 239 84% 67%; --primary-foreground: 0 0% 98%; --secondary: 240 4% 16%; --border: 0 0% 14.9%; --muted: 0 0% 14.9%; --muted-foreground: 0 0% 63.9%; } }\nbody { background: hsl(var(--background)); color: hsl(var(--foreground)); }" },
    ],
    dependencies: ["next@14.2.5", "react@19.2.5", "react-dom@19.2.5", "lucide-react@^0.400.0", "recharts@^2.12.0", "tailwind-merge@^2.3.0", "class-variance-authority@^0.7.0", "clsx@^2.1.0"],
    env: [],
  },
  saas: {
    files: [],
    dependencies: ["next@14.2.5", "react@19.2.5"],
    env: [],
  },
};
