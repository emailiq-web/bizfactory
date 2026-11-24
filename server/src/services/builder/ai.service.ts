import { multiAIService } from "./multi-ai.service.js";
import type { AIProvider, AIMessage, AICodeResponse, AIStoreResponse, ProviderInfo } from "./multi-ai.service.js";
import { logger } from "../../utils/logger.js";

export type { AIProvider, AIMessage, AICodeResponse, AIStoreResponse, ProviderInfo };

export const aiService = {
  getAvailableProviders: multiAIService.getAvailableProviders,

  async generateStore(
    params: { 
      niche: string; 
      name?: string; 
      description?: string; 
      tone?: string; 
      language?: string;
    },
    options?: { provider?: AIProvider }
  ) {
    logger.info(`[aiService] Generating store for niche: ${params.niche}, provider: ${options?.provider || "auto"}`);
    return multiAIService.generateStore(params, options);
  },

  async generateCode(
    userPrompt: string,
    options?: {
      provider?: AIProvider;
      productContext?: string;
      themeContext?: string;
    }
  ) {
    logger.info(`[aiService] Generating code, provider: ${options?.provider || "auto"}`);
    return multiAIService.generateCode(userPrompt, options);
  },

  async generateImage(
    prompt: string, 
    n = 1, 
    size: "256x256" | "512x512" | "1024x1024" = "1024x1024",
    options?: { provider?: AIProvider }
  ) {
    logger.info(`[aiService] Generating image, provider: ${options?.provider || "auto"}`);
    return multiAIService.generateImage(prompt, { n, size, ...options });
  },

  async chatCompletion(
    messages: { role: "user" | "assistant" | "system"; content: string }[],
    options?: { provider?: AIProvider }
  ) {
    return multiAIService.chatCompletion(messages, options);
  },
};
