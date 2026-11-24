export type BuilderStep = "chat" | "editor" | "preview" | "deploying" | "done";

export type AIProvider = "openai" | "anthropic" | "deepseek" | "groq" | "auto";

export interface ProviderInfo {
  name: string;
  available: boolean;
  model: string;
}

export interface BuilderFile {
  path: string;
  content: string;
}

export interface BuilderMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  files?: BuilderFile[];
}

export interface BuilderProject {
  id: string;
  name: string;
  description: string;
  files: BuilderFile[];
  dependencies: string[];
  env: Record<string, string>;
  createdAt: string;
  updatedAt: string;
  previewUrl?: string;
  /** URL confirmée par un statut Vercel `ready` (jamais fabriquée). */
  deployedUrl?: string;
  /** Identifiant Vercel associé, nécessaire pour revérifier le statut. */
  deploymentId?: string;
}

export interface AIResponse {
  files: BuilderFile[];
  dependencies: string[];
  env: string[];
}

export type DeployStatus = "idle" | "deploying" | "success" | "error";

export type AppType = "ecommerce" | "landing" | "dashboard" | "saas" | "blog" | "portfolio";
