'use client'
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';

import "../../pages/Login.css";

interface SignUpCard2Props {
  onSignUp?: (name: string, email: string, password: string) => Promise<void>;
  onGoogleSignUp?: () => void;
  onAppleSignUp?: () => void;
  onMicrosoftSignUp?: () => void;
  onPhoneSignUp?: () => void;
  onSignIn?: () => void;
  error?: string;
  loading?: boolean;
}

/**
 * Inscription — même habillage que la connexion (carte claire + panneau sombre).
 * Les règles visuelles et le comportement mobile (formulaire en premier) sont
 * partagés via Login.css pour éviter deux parcours d'authentification divergents.
 */
export function SignUpCard2({
  onSignUp,
  onGoogleSignUp,
  onAppleSignUp,
  onMicrosoftSignUp,
  onPhoneSignUp,
  onSignIn,
  error,
  loading,
}: SignUpCard2Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const busy = Boolean(loading);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    await onSignUp?.(name, email, password);
  };

  return (
    <div className="bf-lg">
      <main className="bf-lg__wrap">
        <div className="bf-lg__top">
          <Link to="/login" className="bf-lg__back" onClick={onSignIn}>
            <ArrowLeft size={15} /> Retour à la connexion
          </Link>
          <span className="bf-lg__chip"><ShieldCheck size={13} /> Espace sécurisé</span>
        </div>

        <div className="bf-lg__grid">
          <section className="bf-lg__card">
            <span className="bf-lg__eyebrow">Créer un compte</span>
            <h1 className="bf-lg__title">Lancez votre boutique</h1>
            <p className="bf-lg__sub">
              Quelques informations suffisent pour créer votre espace BizFactory.
            </p>

            {error && <div className="bf-lg__notice" role="alert">{error}</div>}

            <form className="bf-lg__form" onSubmit={handleSubmit}>
              <div className="bf-lg__field">
                <label className="bf-lg__label" htmlFor="signup-name">Nom complet</label>
                <div className="bf-lg__input-wrap">
                  <User className="bf-lg__input-icon" size={17} aria-hidden="true" />
                  <input
                    id="signup-name"
                    className="bf-lg__input"
                    type="text"
                    autoComplete="name"
                    placeholder="Votre nom"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="bf-lg__field">
                <label className="bf-lg__label" htmlFor="signup-email">Adresse e-mail</label>
                <div className="bf-lg__input-wrap">
                  <Mail className="bf-lg__input-icon" size={17} aria-hidden="true" />
                  <input
                    id="signup-email"
                    className="bf-lg__input"
                    type="email"
                    autoComplete="email"
                    placeholder="vous@exemple.com"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="bf-lg__field">
                <label className="bf-lg__label" htmlFor="signup-password">Mot de passe</label>
                <div className="bf-lg__input-wrap">
                  <Lock className="bf-lg__input-icon" size={17} aria-hidden="true" />
                  <input
                    id="signup-password"
                    className="bf-lg__input"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="8 caractères minimum"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={8}
                  />
                  <button
                    type="button"
                    className="bf-lg__eye"
                    onClick={() => setShowPassword((visible) => !visible)}
                    aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <div className="bf-lg__between">
                  <span className="bf-lg__hint">8 caractères minimum, avec une majuscule et un chiffre.</span>
                </div>
              </div>

              <button type="submit" className="bf-lg__submit" disabled={busy || !name || !email || !password}>
                {busy ? <Loader2 className="bf-lg__spin" /> : <User size={16} />}
                {busy ? "Création du compte…" : "Créer mon compte"}
                {!busy && <ArrowRight size={16} />}
              </button>
            </form>

            <div className="bf-lg__sep">ou continuer avec</div>
            <div className="bf-lg__providers">
              {onGoogleSignUp && (
                <button type="button" className="bf-lg__provider" onClick={onGoogleSignUp} disabled={busy}>
                  <span className="bf-lg__provider-mark" aria-hidden="true">G</span>
                  Google
                </button>
              )}
              {onMicrosoftSignUp && (
                <button type="button" className="bf-lg__provider" onClick={onMicrosoftSignUp} disabled={busy}>
                  <span className="bf-lg__provider-mark" aria-hidden="true">M</span>
                  Microsoft
                </button>
              )}
              {onAppleSignUp && (
                <button type="button" className="bf-lg__provider" onClick={onAppleSignUp} disabled={busy}>
                  <span className="bf-lg__provider-mark" aria-hidden="true">A</span>
                  Apple
                </button>
              )}
              {onPhoneSignUp && (
                <button type="button" className="bf-lg__provider" onClick={onPhoneSignUp} disabled={busy}>
                  <span className="bf-lg__provider-mark" aria-hidden="true"><Phone size={14} /></span>
                  S'inscrire par SMS
                </button>
              )}
            </div>

            <p className="bf-lg__signup">
              Déjà un compte ?{' '}
              <Link to="/login" className="bf-lg__link" onClick={onSignIn}>Se connecter</Link>
            </p>
          </section>

          <aside className="bf-lg__aside">
            <span className="bf-lg__aside-badge"><Sparkles size={13} /> Créé pour les e-commerçants</span>
            <h2 className="bf-lg__aside-title">Une boutique prête à vendre en 5 minutes.</h2>
            <p className="bf-lg__aside-text">
              Créez votre compte, ajoutez vos produits et commencez à vendre, sans installation.
            </p>
            <ul className="bf-lg__aside-list">
              <li><Check size={16} /> Générez des fiches produits avec l'IA</li>
              <li><Check size={16} /> Gérez catalogues et commandes au même endroit</li>
              <li><Check size={16} /> Suivez vos ventes et vos commandes en temps réel</li>
            </ul>
            <p className="bf-lg__aside-foot">
              Une question ? <a href="mailto:contact@bizfactory.fr">Contactez l'équipe</a>, nous vous répondons rapidement.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
