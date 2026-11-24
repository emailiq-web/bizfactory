import type { Request, Response, NextFunction } from "express";
import { supabaseAdmin } from "../config/database.js";
import { UnauthorizedError, ForbiddenError } from "../utils/errors.js";

declare module "express-serve-static-core" {
  interface Request {
    userId?: string;
    userRole?: string;
    userEmail?: string;
    /** Preuve Supabase Auth, jamais une affirmation du navigateur. */
    userEmailConfirmedAt?: string | null;
    /** Jeton brut vérifié, nécessaire aux RPC qui lisent auth.uid(). */
    accessToken?: string;
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(new UnauthorizedError("Token manquant"));
  }
  const token = header.slice(7);
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    return next(new UnauthorizedError("Token invalide ou expiré"));
  }
  req.userId = data.user.id;
  req.userEmail = data.user.email;
  req.userEmailConfirmedAt = data.user.email_confirmed_at ?? null;
  req.accessToken = token;
  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .single();
  req.userRole = (profile as any)?.role || "user";
  next();
}

export async function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.userRole !== "admin") {
    return next(new ForbiddenError("Accès administrateur requis"));
  }
  next();
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return next();
  const token = header.slice(7);
  supabaseAdmin.auth.getUser(token).then(({ data }) => {
    if (data.user) {
      req.userId = data.user.id;
      req.userEmail = data.user.email;
      req.userEmailConfirmedAt = data.user.email_confirmed_at ?? null;
    }
    next();
  }).catch(() => next());
}
