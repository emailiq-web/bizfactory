import type { Request, Response, NextFunction } from "express";
import { aiService, AIProvider } from "../services/builder/ai.service.js";
import { deploymentService } from "../services/builder/deployment.service.js";
import { logger } from "../utils/logger.js";

function extractProvider(body: any): AIProvider | undefined {
  const provider = body.provider;
  if (provider === "openai" || provider === "anthropic" || provider === "auto") {
    return provider;
  }
  return undefined;
}

export const builderController = {
  async getProviders(req: Request, res: Response, next: NextFunction) {
    try {
      const providers = aiService.getAvailableProviders();
      res.json({
        providers,
        default: providers.length > 0 ? providers[0].name : null,
      });
    } catch (err) { next(err); }
  },

  async generateStore(req: Request, res: Response, next: NextFunction) {
    try {
      const { niche, name, description, tone, language, ...rest } = req.body;
      const provider = extractProvider(rest);
      
      logger.info(`[Builder] generateStore - niche: ${niche}, provider: ${provider || "auto"}`);
      
      const result = await aiService.generateStore(
        { niche, name, description, tone, language },
        { provider }
      );
      res.json(result);
    } catch (err) { next(err); }
  },

  async generateCode(req: Request, res: Response, next: NextFunction) {
    try {
      const { prompt, productContext, themeContext, ...rest } = req.body;
      const provider = extractProvider(rest);
      
      logger.info(`[Builder] generateCode - length: ${prompt?.length || 0}, provider: ${provider || "auto"}`);
      
      const result = await aiService.generateCode(prompt, {
        provider,
        productContext,
        themeContext,
      });
      res.json(result);
    } catch (err) { next(err); }
  },

  async generateImage(req: Request, res: Response, next: NextFunction) {
    try {
      const { prompt, n, size, ...rest } = req.body;
      const provider = extractProvider(rest);
      
      const urls = await aiService.generateImage(prompt, n || 1, size || "1024x1024", { provider });
      res.json({ images: urls });
    } catch (err) { next(err); }
  },

  async chat(req: Request, res: Response, next: NextFunction) {
    try {
      const { messages, ...rest } = req.body;
      const provider = extractProvider(rest);
      
      const reply = await aiService.chatCompletion(messages, { provider });
      res.json({ reply });
    } catch (err) { next(err); }
  },

  async deploy(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await deploymentService.deployToVercel(req.body.files, req.body.projectName);
      res.json(result);
    } catch (err) { next(err); }
  },
};
