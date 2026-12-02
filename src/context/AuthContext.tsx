"use client";
import { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { supabase, type SupabaseClient } from "../lib/supabase";
import { getOAuthRedirectTo, getPasswordResetRedirectTo, safeNextPath } from "../lib/authConfig";
import { usePresenceTracker } from "../lib/realtime";
import { requestTransactionalEmail } from "../lib/email";
import { consumePendingConfirmation, rememberPendingConfirmation } from "../lib/pendingConfirmation";
import type { Subscription } from "../lib/types";

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
  license_key: string | null;
  license_active: boolean;
  subscription?: Subscription;
  referral_code?: string;
  referred_by?: string;
  referral_credits?: number;
  trial_end?: string;
}

type ProfileRow = {
  id: string;
  email: string;
  name: string;
  role: string;
  license_key: string | null;
  license_active: boolean;
};

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  signIn: (email: string, password: string, captchaToken?: string) => Promise<void>;
  signUp: (email: string, password: string, name: string, captchaToken?: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithMicrosoft: () => Promise<void>;
  signInWithPhone: (phone: string) => Promise<void>;
  verifyPhoneOtp: (phone: string, token: string) => Promise<void>;
  supabase: SupabaseClient;
  resetPassword: (email: string, captchaToken?: string) => Promise<void>;
  resendConfirmation: (email: string, captchaToken?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Source unique de vérité pour la validation des redirections post-auth.
// Réexporté pour compatibilité avec les imports existants (App, Login, Register).
export { safeNextPath };

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [supabaseClient] = useState<SupabaseClient>(supabase);
  // Mémoire de session : identifiants déjà vus comme confirmés. Elle sert
  // uniquement à détecter la transition réelle vers email_confirmed_at ;
  // la preuve d'envoi reste exclusivement côté serveur (JWT + emailConfirmed).
  const confirmedUsersRef = useRef<Set<string>>(new Set());

  // Publie la présence de l'utilisateur connecté sur le canal partagé :
  // c'est cette donnée que la vue admin "Temps réel" affiche.
  usePresenceTracker(user);

  const fetchUser = useCallback(async (authUser: { id: string; email?: string; email_confirmed_at?: string | null; user_metadata?: Record<string, unknown> }) => {
    const email = authUser.email ?? "";
    const { data: profileData, error: profileError } = await supabaseClient
      .from("profiles")
      .select("id, email, name, role, license_key, license_active, created_at")
      .eq("id", authUser.id)
      .maybeSingle();
    // Une panne réseau ou une policy RLS défaillante ne doit jamais être
    // interprétée comme « profil absent » : on refuserait l'accès à tort et on
    // tenterait une insertion inutile. On laisse l'appelant gérer l'erreur.
    if (profileError) throw profileError;
    const profile = profileData as ProfileRow | null;

    if (profile) {
      setUser({
        id: profile.id,
        email: profile.email,
        name: profile.name,
        role: profile.role,
        license_key: profile.license_key,
        license_active: profile.license_active,
      });
      // Ne réécrire les métadonnées que si le rôle a changé : updateUser déclenche
      // onAuthStateChange, qui rappellerait fetchUser en boucle (429 Supabase).
      if (authUser.user_metadata?.role !== profile.role) {
        await supabaseClient.auth.updateUser({
          data: { role: profile.role },
        });
      }
    } else {
      // Le rôle et la licence sont définis par la base (trigger + RLS).
      // Le navigateur ne peut ni les revendiquer ni les écrire.
      const { error: insertError } = await supabaseClient.from("profiles").insert({
        id: authUser.id,
        email,
        name: (typeof authUser.user_metadata?.name === "string" ? authUser.user_metadata.name : undefined) || email.split("@")[0],
      });
      // Un doublon (`23505`) signifie que le trigger `handle_new_user` a créé le
      // profil entre le select et l'insert : le compte est utilisable. Toute
      // autre erreur (RLS, réseau) doit remonter au lieu d'être ignorée, sinon
      // l'utilisateur navigue avec un profil inexistant côté base.
      if (insertError && insertError.code !== "23505") throw insertError;
      if (authUser.user_metadata?.role !== "user") {
        await supabaseClient.auth.updateUser({
          data: { role: "user" },
        });
      }
      setUser({
        id: authUser.id,
        email,
        name: (typeof authUser.user_metadata?.name === "string" ? authUser.user_metadata.name : undefined) || email.split("@")[0],
        role: "user",
        license_key: null,
        license_active: false,
      });
    }
  }, [supabaseClient]);

  useEffect(() => {
    let cancelled = false;

    const loadSession = async () => {
      try {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session?.user) {
          // Session restaurée : on initialise la mémoire SANS déclencher d'e-mail.
          // Un simple rechargement de page n'est jamais une preuve de confirmation.
          if (session.user.email_confirmed_at) {
            confirmedUsersRef.current.add(session.user.id);
          }
          // Attendre le chargement du profil avant de lever isLoading : sinon les
          // guards voient user=null et redirigent vers /login alors que la session
          // existe bien (session restaurée depuis localStorage).
          await fetchUser(session.user);
        }
      } catch (err) {
        // Sans ce catch, un échec réseau / RLS laissait isLoading=true pour
        // toujours : /auth/callback et /reset-password restaient bloqués.
        console.error("Auth: échec du chargement de la session", err);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadSession();

    const { data: authListener } = supabaseClient.auth.onAuthStateChange(async (event, session) => {
      try {
        if (session?.user) {
          const userId = session.user.id;
          const confirmed = Boolean(session.user.email_confirmed_at);
          if (confirmed && !confirmedUsersRef.current.has(userId)) {
            confirmedUsersRef.current.add(userId);
            // Trois conditions pour l'e-mail « adresse confirmée » :
            // 1. l'événement est réel — `INITIAL_SESSION` n'est qu'une session
            //    restaurée au chargement, jamais une preuve de confirmation ;
            // 2. le compte vient du fournisseur e-mail — un compte OAuth arrive
            //    déjà confirmé et n'a rien à confirmer ;
            // 3. l'inscription non confirmée a bien été vue dans ce navigateur.
            // Le serveur revérifie ensuite `email_confirmed_at` depuis le JWT.
            const isEmailProvider = session.user.app_metadata?.provider === "email";
            if (
              event !== "INITIAL_SESSION" &&
              isEmailProvider &&
              consumePendingConfirmation(userId)
            ) {
              requestTransactionalEmail("email_confirmed");
            }
          } else if (!confirmed) {
            confirmedUsersRef.current.delete(userId);
          }
          await fetchUser(session.user);
        } else {
          confirmedUsersRef.current.clear();
          setUser(null);
        }
      } catch (err) {
        console.error("Auth: échec du chargement du profil", err);
        setUser(null);
      }
    });

    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, [supabaseClient, fetchUser]);

  const signIn = useCallback(async (email: string, password: string, captchaToken?: string) => {
    const { error } = await supabaseClient.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken },
    });
    if (error) throw error;
  }, [supabaseClient]);

  const signUp = useCallback(async (email: string, password: string, name: string, captchaToken?: string) => {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        captchaToken,
        emailRedirectTo: getOAuthRedirectTo(),
      },
    });
    if (error) throw error;
    // Sans session, l'adresse doit être confirmée : on mémorise l'identifiant
    // pour reconnaître plus tard le clic sur le lien (voir pendingConfirmation).
    if (!data.session && data.user?.id) rememberPendingConfirmation(data.user.id);
    // La confirmation e-mail peut empêcher Supabase de créer une session.
    // L'appelant doit pouvoir le savoir au lieu de supposer l'utilisateur connecté.
    return Boolean(data.session);
  }, [supabaseClient]);

  const signOut = useCallback(async () => {
    await supabaseClient.auth.signOut();
    setUser(null);
  }, [supabaseClient]);

  const signInWithGoogle = useCallback(async () => {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: getOAuthRedirectTo() },
    });
    if (error) throw error;
  }, [supabaseClient]);

  const signInWithApple = useCallback(async () => {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "apple",
      options: { redirectTo: getOAuthRedirectTo() },
    });
    if (error) throw error;
  }, [supabaseClient]);

  const signInWithMicrosoft = useCallback(async () => {
    const { error } = await supabaseClient.auth.signInWithOAuth({
      provider: "azure",
      options: { redirectTo: getOAuthRedirectTo() },
    });
    if (error) throw error;
  }, [supabaseClient]);

  /** Envoie un code SMS. La session n'est établie qu'après verifyPhoneOtp(). */
  const signInWithPhone = useCallback(async (phone: string) => {
    const { error } = await supabaseClient.auth.signInWithOtp({ phone });
    if (error) throw error;
  }, [supabaseClient]);

  /** Vérifie le code SMS : sans cette étape, aucune session n'est créée. */
  const verifyPhoneOtp = useCallback(async (phone: string, token: string) => {
    const { error } = await supabaseClient.auth.verifyOtp({
      phone,
      token: token.trim(),
      type: "sms",
    });
    if (error) throw error;
  }, [supabaseClient]);

  const resetPassword = useCallback(async (email: string, captchaToken?: string) => {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: getPasswordResetRedirectTo(),
      captchaToken,
    });
    if (error) throw error;
  }, [supabaseClient]);

  /**
   * Renvoi de l'e-mail de confirmation d'inscription.
   *
   * `type: "signup"` ne renvoie rien si l'adresse est déjà confirmée ; l'UI
   * n'annonce donc jamais « e-mail envoyé » mais « si un compte reste à
   * confirmer ». Aucun compte n'est créé ni modifié par cet appel.
   */
  const resendConfirmation = useCallback(async (email: string, captchaToken?: string) => {
    const { error } = await supabaseClient.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: getOAuthRedirectTo(), captchaToken },
    });
    if (error) throw error;
  }, [supabaseClient]);

  return (
    <AuthContext.Provider value={{
      user,
      isLoading,
      signIn,
      signUp,
      signOut,
      signInWithGoogle,
      signInWithApple,
      signInWithMicrosoft,
      signInWithPhone,
      verifyPhoneOtp,
      resetPassword,
      resendConfirmation,
      supabase: supabaseClient,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth doit être utilisé à l'intérieur d'un AuthProvider");
  }
  return context;
}
