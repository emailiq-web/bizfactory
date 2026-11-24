import type { BuilderFile } from "../../types/builder";
import { EdgeError, invokeEdge } from "../edge";

/**
 * Déploiement Vercel du builder : le token reste côté Edge Function.
 *
 * Ce parcours est distinct de la publication de la vitrine BizFactory
 * (`lib/storePublication.ts`) : il écrit `deploy_status` / `deploy_url` côté
 * projet builder et ne rend PAS une boutique visible dans la vitrine.
 *
 * Aucune URL n'est fabriquée et aucun succès n'est déduit d'un timer : le
 * déploiement n'est considéré comme réussi qu'après un statut Vercel `ready`
 * réellement renvoyé par le serveur.
 */

export type DeploymentStatus = "ready" | "building" | "error";

export interface VercelDeployment {
  url: string;
  id: string;
}

export class DeployError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "DeployError";
    this.code = code;
  }
}

function asDeployError(error: unknown, fallbackCode: string, fallbackMessage: string): DeployError {
  if (error instanceof DeployError) return error;
  if (error instanceof EdgeError) return new DeployError(error.code, error.message);
  return new DeployError(fallbackCode, fallbackMessage);
}

/** Exige une URL publique https réelle, jamais une chaîne fabriquée localement. */
function requirePublicUrl(value: unknown): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new DeployError("deploy_failed", "Le déploiement n'a pas renvoyé d'URL publique valide");
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:" || !parsed.hostname.includes(".")) throw new Error();
  } catch {
    throw new DeployError("deploy_failed", "Le déploiement n'a pas renvoyé d'URL publique valide");
  }
  return value;
}

/** Lance le déploiement via l'Edge Function et valide la réponse serveur. */
export async function deployProject(
  name: string,
  files: BuilderFile[],
  env?: Record<string, string>,
): Promise<VercelDeployment> {
  let result: { url?: string; id?: string };
  try {
    result = await invokeEdge<{ url?: string; id?: string }>("builder-deploy", {
      action: "deploy",
      name,
      files: files.map((f) => ({ path: f.path, content: f.content })),
      env,
    });
  } catch (error) {
    throw asDeployError(error, "deploy_failed", "Déploiement impossible, réessayez");
  }

  const url = requirePublicUrl(result?.url);
  if (typeof result?.id !== "string" || result.id.length === 0) {
    throw new DeployError("deploy_failed", "Le déploiement n'a pas renvoyé d'identifiant valide");
  }
  return { url, id: result.id };
}

/** Lit le statut réel d'un déploiement Vercel ; aucune valeur simulée. */
export async function getDeploymentStatus(deploymentId: string): Promise<DeploymentStatus> {
  if (typeof deploymentId !== "string" || deploymentId.length === 0) {
    throw new DeployError("status_failed", "Identifiant de déploiement invalide");
  }

  let result: { status?: DeploymentStatus };
  try {
    result = await invokeEdge<{ status?: DeploymentStatus }>("builder-deploy", {
      action: "status",
      id: deploymentId,
    });
  } catch (error) {
    throw asDeployError(error, "status_failed", "Impossible de vérifier le déploiement, réessayez");
  }

  const status = result?.status;
  if (status !== "ready" && status !== "building" && status !== "error") {
    throw new DeployError("status_failed", "Statut de déploiement invalide");
  }
  return status;
}

const MAX_STATUS_CHECKS = 20;
const STATUS_INTERVAL_MS = 3000;

/**
 * Déploie puis n'accepte l'URL qu'après un statut `ready` confirmé par Vercel.
 * Un statut `error`, un dépassement du délai ou une erreur serveur sont des
 * échecs explicites : jamais une URL « probablement » en ligne.
 */
export async function deployAndVerify(
  name: string,
  files: BuilderFile[],
  env?: Record<string, string>,
): Promise<VercelDeployment> {
  const deployment = await deployProject(name, files, env);

  for (let attempt = 0; attempt < MAX_STATUS_CHECKS; attempt++) {
    const status = await getDeploymentStatus(deployment.id);
    if (status === "ready") return deployment;
    if (status === "error") {
      throw new DeployError("deploy_failed", "Le déploiement Vercel a échoué, réessayez");
    }
    if (attempt < MAX_STATUS_CHECKS - 1) {
      await new Promise((resolve) => setTimeout(resolve, STATUS_INTERVAL_MS));
    }
  }

  throw new DeployError("deploy_timeout", "Le déploiement met trop de temps, réessayez");
}
