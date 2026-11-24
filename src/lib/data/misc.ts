import { api } from "../api/client";
import { sb } from "./helpers";

export async function trial() {
  return { trial_available: true };
}

export async function invokeLLM(prompt: string, context?: string) {
  if (sb()) {
    return api.post<{ reply: string }>("/builder/chat", {
      messages: [
        { role: "system", content: context || "Tu es un assistant e-commerce." },
        { role: "user", content: prompt },
      ],
    });
  }
  return { reply: "[Mock AI response] " + prompt.slice(0, 50) };
}

export function gamification() {
  return {
    badges: [],
    challenges: [],
    points: 0,
    level: 1,
  };
}

export function isFeatureEnabled(_key: string): boolean {
  void _key; // TODO: Brancher sur featureFlags.ts ; tous les flags sont actifs pour l'instant.
  return true;
}

export function getFeatureStatus(_key: string): string {
  void _key; // TODO: Brancher sur featureFlags.ts ; statut par défaut pour l'instant.
  return "active";
}
