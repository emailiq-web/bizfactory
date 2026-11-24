import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";

export const deploymentService = {
  async deployToVercel(files: Record<string, string>, projectName: string) {
    if (!env.VERCEL_TOKEN) {
      logger.warn("Vercel non configuré, déploiement simulé");
      return { url: `https://${projectName}.vercel.app`, mock: true };
    }
    const res = await fetch("https://api.vercel.com/v13/deployments", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.VERCEL_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: projectName,
        files: Object.entries(files).map(([name, content]) => ({
          file: name, content,
        })),
        projectSettings: { framework: "vite" },
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      logger.error("Vercel deploy error:", err);
      throw new Error("Échec du déploiement Vercel");
    }
    const data: any = await res.json();
    return { url: `https://${data.alias || data.url}`, deploymentId: data.id };
  },
};
