import OpenAI from "openai";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export type AIProvider = "openai" | "anthropic" | "deepseek" | "groq" | "auto";
export type AIMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export interface AICodeResponse {
  files: Array<{
    path: string;
    content: string;
  }>;
  dependencies?: string[];
  env?: string[];
}

export interface AIStoreResponse {
  name: string;
  tagline: string;
  description: string;
  logo_concept: string;
  primary_color: string;
  secondary_color: string;
  font_style: string;
  pricing_strategy: string;
  target_audience: string;
  products: Array<{
    name: string;
    description: string;
    price: number;
    category: string;
    tags: string[];
  }>;
}

export interface ProviderInfo {
  name: string;
  available: boolean;
  model: string;
}

let openaiClient: OpenAI | null = null;
let deepseekClient: OpenAI | null = null;
let groqClient: OpenAI | null = null;

function getOpenAI(): OpenAI {
  if (!openaiClient) {
    if (!env.OPENAI_API_KEY) throw new Error("OpenAI API Key not configured");
    openaiClient = new OpenAI({ apiKey: env.OPENAI_API_KEY });
  }
  return openaiClient;
}

function getDeepSeek(): OpenAI {
  if (!deepseekClient) {
    if (!env.DEEPSEEK_API_KEY) throw new Error("DeepSeek API Key not configured");
    deepseekClient = new OpenAI({
      apiKey: env.DEEPSEEK_API_KEY,
      baseURL: env.DEEPSEEK_BASE_URL,
    });
  }
  return deepseekClient;
}

function getGroq(): OpenAI {
  if (!groqClient) {
    if (!env.GROQ_API_KEY) throw new Error("Groq API Key not configured");
    groqClient = new OpenAI({
      apiKey: env.GROQ_API_KEY,
      baseURL: env.GROQ_BASE_URL,
    });
  }
  return groqClient;
}

function getAvailableProviders(): ProviderInfo[] {
  const providers: ProviderInfo[] = [];
  
  if (env.GROQ_API_KEY) {
    providers.push({
      name: "groq",
      available: true,
      model: env.GROQ_MODEL,
    });
  }
  
  if (env.DEEPSEEK_API_KEY) {
    providers.push({
      name: "deepseek",
      available: true,
      model: env.DEEPSEEK_MODEL,
    });
  }
  
  if (env.ANTHROPIC_API_KEY) {
    providers.push({
      name: "anthropic",
      available: true,
      model: env.ANTHROPIC_MODEL,
    });
  }
  
  if (env.OPENAI_API_KEY) {
    providers.push({
      name: "openai",
      available: true,
      model: env.OPENAI_MODEL,
    });
  }
  
  return providers;
}

function selectProvider(preferred?: AIProvider): "openai" | "anthropic" | "deepseek" | "groq" {
  const available = getAvailableProviders();
  
  if (available.length === 0) {
    throw new Error("No AI provider configured. Set GROQ_API_KEY (FREE), DEEPSEEK_API_KEY, ANTHROPIC_API_KEY, or OPENAI_API_KEY.");
  }
  
  if (!preferred || preferred === "auto") {
    const deepseek = available.find(p => p.name === "deepseek");
    if (deepseek) return "deepseek";
    
    const anthropic = available.find(p => p.name === "anthropic");
    if (anthropic) return "anthropic";
    
    const groq = available.find(p => p.name === "groq");
    if (groq) return "groq";
    
    return "openai";
  }
  
  const found = available.find(p => p.name === preferred);
  if (!found) {
    logger.warn(`Preferred provider ${preferred} not available, using ${available[0].name}`);
    return available[0].name as "openai" | "anthropic" | "deepseek" | "groq";
  }
  
  return preferred as "openai" | "anthropic" | "deepseek" | "groq";
}

const ECOMMERCE_PREMIUM_PROMPT = `You are a premium e-commerce frontend engineer (Nike/Supreme level).

Build a complete, WORKING Next.js 14 e-commerce store.

OUTPUT ONLY VALID JSON:
{
  "files": [{"path": "src/app/page.tsx", "content": "..."}],
  "dependencies": ["next@14.2.5", "react@19.2.5", "framer-motion@^11.0.0", "lucide-react@^0.400.0", "clsx@^2.1.0", "tailwind-merge@^2.3.0"],
  "env": []
}

REQUIRED FEATURES:
1. Sticky navbar (logo, nav, cart with badge, mobile menu)
2. Full viewport hero (bold typography, "SHOP NOW" CTA)
3. Responsive product grid (cards with image zoom hover, badges)
4. Slide-in shopping cart (add/remove, quantity, subtotal)
5. Newsletter footer

TECH: Next.js 14 App Router, React 19, TypeScript, Tailwind, Framer Motion animations.

STYLE: Premium luxury (Nike/Supreme) - bold headings, generous whitespace, micro-interactions.

MAKE IT WORK ON FIRST TRY. NO placeholders. USE provided products/themes if given.`;

const STORE_GENERATION_PROMPT_PREFIX = `You are an expert e-commerce strategist and brand designer. Create a complete online store concept.

Return ONLY valid JSON with this exact structure:
{
  "name": "Store Name",
  "tagline": "Brief catchy tagline",
  "description": "Longer store description (2-3 sentences)",
  "logo_concept": "Visual description for logo design",
  "primary_color": "#hex",
  "secondary_color": "#hex",
  "font_style": "Space Grotesk | Inter | Poppins",
  "pricing_strategy": "e.g., Premium mid-range",
  "target_audience": "e.g., Tech professionals 20-45",
  "products": [
    {
      "name": "Product Name",
      "description": "Product description (2 sentences)",
      "price": 99.99,
      "category": "Category",
      "tags": ["tag1", "tag2"]
    }
  ]
}

Guidelines:
- Generate 5-8 products with realistic prices
- Use modern, appealing color palettes (not too bright)
- Font choices: Space Grotesk (tech/modern), Inter (clean/safe), Poppins (friendly)
- Make product names and descriptions sound professional but appealing
- Prices in USD, realistic for the niche
- Categories should be specific to the niche

Store details:
`;

function parseJSONResponse(content: string): any {
  let cleaned = content.trim();
  
  const jsonBlockMatch = cleaned.match(/```(?:json)?\n?([\s\S]*?)\n?```/);
  if (jsonBlockMatch) {
    cleaned = jsonBlockMatch[1].trim();
  }
  
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    cleaned = jsonMatch[0];
  }
  
  try {
    return JSON.parse(cleaned);
  } catch {
    logger.warn("First parse attempt failed, trying to fix JSON...");
    
    try {
      const fixed = cleaned
        .replace(/,\s*([\]}])/g, '$1')
        .replace(/([[{])\s*,/g, '$1')
        .replace(/':/g, '":')
        .replace(/:'/g, ':"')
        .replace(/([{,])\s*'([^']+)'\s*:/g, '$1"$2":')
        .replace(/:\s*'([^']*)'/g, ': "$1"');
      
      return JSON.parse(fixed);
    } catch (e2) {
      throw new Error(`Failed to parse AI response. Raw content (first 500 chars):\n${content.slice(0, 500)}`, { cause: e2 });
    }
  }
}

async function callOpenAI(
  messages: AIMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  const o = getOpenAI();
  const model = options?.model || env.OPENAI_MODEL;
  
  logger.info(`[OpenAI] Calling ${model} with ${messages.length} messages`);
  
  const response = await o.chat.completions.create({
    model,
    messages: messages.map(m => ({
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    })),
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 8000,
    response_format: options?.jsonMode ? { type: "json_object" } : undefined,
  });
  
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from OpenAI");
  
  return content;
}

async function callDeepSeek(
  messages: AIMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  const ds = getDeepSeek();
  const model = options?.model || env.DEEPSEEK_MODEL;
  
  logger.info(`[DeepSeek] Calling ${model} with ${messages.length} messages`);
  
  const response = await ds.chat.completions.create({
    model,
    messages: messages.map(m => ({
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    })),
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 8000,
    response_format: options?.jsonMode ? { type: "json_object" } : undefined,
  });
  
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from DeepSeek");
  
  return content;
}

async function callGroq(
  messages: AIMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  const gq = getGroq();
  const model = options?.model || env.GROQ_MODEL;
  
  logger.info(`[Groq] Calling ${model} with ${messages.length} messages`);
  
  const response = await gq.chat.completions.create({
    model,
    messages: messages.map(m => ({
      role: m.role as "system" | "user" | "assistant",
      content: m.content,
    })),
    temperature: options?.temperature ?? 0.7,
    max_tokens: options?.maxTokens ?? 8000,
    response_format: options?.jsonMode ? { type: "json_object" } : undefined,
  });
  
  const content = response.choices?.[0]?.message?.content;
  if (!content) throw new Error("Empty response from Groq");
  
  return content;
}

async function callAnthropic(
  messages: AIMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  }
): Promise<string> {
  if (!env.ANTHROPIC_API_KEY) throw new Error("Anthropic API Key not configured");
  
  const model = options?.model || env.ANTHROPIC_MODEL;
  logger.info(`[Anthropic] Calling ${model} with ${messages.length} messages`);
  
  const systemMessage = messages.find(m => m.role === "system");
  const userMessages = messages.filter(m => m.role !== "system");
  
  const formattedMessages = userMessages.map((m, i) => {
    if (i === 0 && m.role === "assistant") {
      return { role: "user" as const, content: `[Continuation] ${m.content}` };
    }
    return { role: m.role as "user" | "assistant", content: m.content };
  });
  
  if (formattedMessages.length === 0 || formattedMessages[0].role === "assistant") {
    formattedMessages.unshift({ role: "user", content: "Hello" });
  }
  
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      system: systemMessage?.content,
      messages: formattedMessages,
      temperature: options?.temperature ?? 0.7,
      max_tokens: options?.maxTokens ?? 8000,
    }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Anthropic API error ${response.status}: ${error}`);
  }
  
  const data = (await response.json()) as { content?: Array<{ text?: string }> };
  const content = data.content?.[0]?.text;
  
  if (!content) throw new Error("Empty response from Anthropic");
  
  return content;
}

async function tryProvider(
  provider: string,
  messages: AIMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  logger.info(`[AI] Trying provider: ${provider}`);
  
  try {
    if (provider === "groq") {
      return await callGroq(messages, options);
    } else if (provider === "deepseek") {
      return await callDeepSeek(messages, options);
    } else if (provider === "openai") {
      return await callOpenAI(messages, options);
    } else if (provider === "anthropic") {
      return await callAnthropic(messages, {
        ...options,
        model: options?.model || env.ANTHROPIC_MODEL,
      });
    }
    throw new Error(`Unknown provider: ${provider}`);
  } catch (e: any) {
    logger.warn(`[AI] Provider ${provider} failed: ${e.message?.slice(0, 200)}`);
    throw e;
  }
}

async function chat(
  messages: AIMessage[],
  options?: {
    provider?: AIProvider;
    model?: string;
    temperature?: number;
    maxTokens?: number;
    jsonMode?: boolean;
  }
): Promise<string> {
  const available = getAvailableProviders();
  
  if (available.length === 0) {
    throw new Error("No AI provider configured");
  }
  
  const explicitProvider = options?.provider;
  
  if (explicitProvider && explicitProvider !== "auto") {
    const hasProvider = available.find(p => p.name === explicitProvider);
    if (!hasProvider) {
      throw new Error(`Selected provider ${explicitProvider} not configured`);
    }
    return tryProvider(explicitProvider, messages, options);
  }
  
  const errors: string[] = [];
  for (const p of available) {
    try {
      return await tryProvider(p.name, messages, options);
    } catch (e: any) {
      const errMsg = e.message || String(e);
      errors.push(`${p.name}: ${errMsg.slice(0, 150)}`);
      logger.warn(`[AI] Fallback: ${p.name} failed, trying next...`);
    }
  }
  
  throw new Error(`All AI providers failed:\n${errors.join("\n")}`);
}

export const multiAIService = {
  getAvailableProviders,
  
  selectProvider,
  
  async generateCode(
    userPrompt: string,
    options?: {
      provider?: AIProvider;
      productContext?: string;
      themeContext?: string;
    }
  ): Promise<AICodeResponse> {
    let systemContent = ECOMMERCE_PREMIUM_PROMPT;
    
    if (options?.productContext) {
      systemContent += `\n\nCRITICAL: USE THESE EXACT PRODUCTS IN YOUR STORE:\n${options.productContext}\n\nDisplay each product with EXACT name, price, description, category. Use image URLs if provided.`;
    }
    
    if (options?.themeContext) {
      systemContent += `\n\nTHEME SETTINGS:\n${options.themeContext}\n\nApply these colors and fonts.`;
    }
    
    const messages: AIMessage[] = [
      { role: "system", content: systemContent },
      { role: "user", content: userPrompt },
    ];
    
    const content = await chat(messages, {
      provider: options?.provider,
      temperature: 0.3,
      maxTokens: 6000,
    });
    
    const parsed = parseJSONResponse(content);
    
    if (!parsed.files || !Array.isArray(parsed.files)) {
      throw new Error("AI response missing 'files' array");
    }
    
    for (const f of parsed.files) {
      if (!f.path || typeof f.content !== "string") {
        throw new Error(`Invalid file entry: ${JSON.stringify(f).slice(0, 200)}`);
      }
    }
    
    return {
      files: parsed.files,
      dependencies: Array.isArray(parsed.dependencies) ? parsed.dependencies : [],
      env: Array.isArray(parsed.env) ? parsed.env : [],
    };
  },
  
  async generateStore(
    params: {
      niche: string;
      name?: string;
      description?: string;
      tone?: string;
      language?: string;
    },
    options?: {
      provider?: AIProvider;
    }
  ): Promise<AIStoreResponse> {
    const lang = params.language || "french";
    
    const details = `
Language: ${lang}
Niche: ${params.niche}
Store Name: ${params.name || `Auto-generated ${params.niche} store`}
Description Context: ${params.description || "(auto-generate compelling description)"}
Tone: ${params.tone || "professional and modern"}
`;
    
    const messages: AIMessage[] = [
      { role: "system", content: STORE_GENERATION_PROMPT_PREFIX + details },
      { role: "user", content: `Generate a complete e-commerce store concept for a ${params.niche} boutique.` },
    ];
    
    const content = await chat(messages, {
      provider: options?.provider,
      temperature: 0.8,
      maxTokens: 4000,
      jsonMode: true,
    });
    
    const parsed = parseJSONResponse(content);
    
    return {
      name: parsed.name || `${params.niche} Store`,
      tagline: parsed.tagline || "Your premium shopping destination",
      description: parsed.description || `Premium ${params.niche} products curated for you.`,
      logo_concept: parsed.logo_concept || `Abstract ${params.niche} mark`,
      primary_color: parsed.primary_color || "#6366f1",
      secondary_color: parsed.secondary_color || "#8b5cf6",
      font_style: parsed.font_style || "Space Grotesk",
      pricing_strategy: parsed.pricing_strategy || "Premium",
      target_audience: parsed.target_audience || "Enthusiasts",
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  },
  
  async generateImage(
    prompt: string,
    options?: {
      n?: number;
      size?: "256x256" | "512x512" | "1024x1024";
      provider?: AIProvider;
    }
  ): Promise<string[]> {
    const provider = selectProvider(options?.provider);
    
    if (provider === "openai" && env.OPENAI_API_KEY) {
      const o = getOpenAI();
      const response = await o.images.generate({
        model: "dall-e-3",
        prompt,
        n: options?.n || 1,
        size: options?.size || "1024x1024",
      });
      return (response.data || []).map((img) => img.url || "").filter(Boolean);
    }
    
    logger.warn("Image generation only supported with OpenAI. Using placeholder images.");
    return [
      "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1024&h=1024&fit=crop",
    ];
  },
  
  async chatCompletion(
    messages: AIMessage[],
    options?: {
      provider?: AIProvider;
      temperature?: number;
      maxTokens?: number;
    }
  ): Promise<string> {
    return chat(messages, options);
  },
};
