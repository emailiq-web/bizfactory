# Templates d'e-mails Supabase Auth — BizFactory

Support : `contact@bizfactory.fr` · Site : `https://bizfactory.fr` · Marque : BizFactory.

Ce document est la source de vérité **locale** des templates à coller dans le
dashboard Supabase (Authentication → Email Templates). Il ne contient aucun
secret. Les e-mails d'application (licence, reçu, waitlist) sont, eux, envoyés
par les Edge Functions `send-email-secure` / `waitlist-welcome` (voir
`supabase/functions/_shared/emailTemplates.ts` et `emailDelivery.ts`).

## Règles figées

- Chiffres et affirmations autorisés uniquement : **35 €** une fois, **-60 %**
  sur les abonnements mensuels suivants, « une boutique prête à vendre en
  5 minutes ». Aucun chiffre d'inscrits, aucune preuve sociale inventée.
- Aucun secret, aucune URL contenant `access_token` / `refresh_token` / code
  dans le texte figé. Les liens d'action sont générés par Supabase via les
  variables ci-dessous.
- `verify-email` ne crée **jamais** de preuve : seule la confirmation Effective
  par Supabase Auth (`email_confirmed_at`, lu côté serveur via le JWT vérifié)
  autorise l'envoi d'un e-mail « bienvenue / adresse confirmée ». Une simple
  visite sur une route ne suffit pas.
- Les variables Supabase autorisées sont exactement : `{{ .ConfirmationURL }}`,
  `{{ .Token }}`, `{{ .TokenHash }}`, `{{ .SiteURL }}`, `{{ .RedirectTo }}`,
  `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .OldEmail }}`, `{{ .Phone }}`,
  `{{ .OldPhone }}`, `{{ .Provider }}`, `{{ .FactorType }}`. Toute autre
  variable est refusée.

Prérequis : l'option **Confirm email** doit être active dans Supabase Auth.
Si elle est désactivée, aucun template personnalisé n'est envoyé à
l'utilisateur et l'e-mail « adresse confirmée » ne doit pas être émis.

---

## 1. Confirm sign up

Objet : `Confirmez votre adresse e-mail — BizFactory`

```html
<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Confirmez votre adresse e-mail</h2>
    <p style="margin:0 0 16px;">Bonjour,</p>
    <p style="margin:0 0 16px;">Confirmez l'adresse <b>{{ .Email }}</b> pour activer votre compte BizFactory et créer une boutique prête à vendre en 5 minutes.</p>
    <p style="margin:0 0 16px;"><a href="{{ .ConfirmationURL }}" style="color:#a5b4fc;">Confirmer mon adresse</a></p>
    <p style="margin:0 0 16px;">Si le lien ne fonctionne pas, copiez ce lien dans votre navigateur : {{ .ConfirmationURL }}</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>
```

## 2. Magic Link / OTP (sign in)

Objet : `Votre lien de connexion — BizFactory`

```html
<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Votre connexion</h2>
    <p style="margin:0 0 16px;">Bonjour,</p>
    <p style="margin:0 0 16px;">Utilisez le lien ci-dessous pour vous connecter à <b>{{ .Email }}</b>.</p>
    <p style="margin:0 0 16px;"><a href="{{ .ConfirmationURL }}" style="color:#a5b4fc;">Se connecter</a></p>
    <p style="margin:0 0 16px;">Code à usage unique : <b>{{ .Token }}</b></p>
    <p style="font-size:12px;color:#888888;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>
```

## 3. Reset password

Objet : `Réinitialisez votre mot de passe — BizFactory`

```html
<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Réinitialisation du mot de passe</h2>
    <p style="margin:0 0 16px;">Bonjour,</p>
    <p style="margin:0 0 16px;">Une demande de réinitialisation a été effectuée pour <b>{{ .Email }}</b>.</p>
    <p style="margin:0 0 16px;"><a href="{{ .ConfirmationURL }}" style="color:#a5b4fc;">Choisir un nouveau mot de passe</a></p>
    <p style="font-size:12px;color:#888888;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>
```

## 4. Reauthentication

Objet : `Vérification de votre identité — BizFactory`

```html
<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Vérification d'identité</h2>
    <p style="margin:0 0 16px;">Bonjour,</p>
    <p style="margin:0 0 16px;">Une vérification d'identité a été demandée pour <b>{{ .Email }}</b>.</p>
    <p style="margin:0 0 16px;">Code à usage unique : <b>{{ .Token }}</b></p>
    <p style="font-size:12px;color:#888888;">Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>
```

## 5. Security notifications (si activées)

Objet : `Activité de sécurité sur votre compte — BizFactory`

```html
<!doctype html><html lang="fr"><body style="margin:0;padding:24px;background:#0a0a0a;color:#e0e0e0;font-family:Inter,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;">
    <h1 style="font-size:20px;color:#ffffff;">BizFactory</h1>
    <h2 style="font-size:18px;">Activité de sécurité</h2>
    <p style="margin:0 0 16px;">Bonjour,</p>
    <p style="margin:0 0 16px;">Une activité de sécurité concernant <b>{{ .Email }}</b> a été relevée (type : {{ .FactorType }}).</p>
    <p style="font-size:12px;color:#888888;">Si vous n'êtes pas à l'origine de cette activité, changez votre mot de passe et contactez le support.</p>
    <p style="font-size:12px;color:#888888;">BizFactory — Une boutique prête à vendre en 5 minutes</p>
    <p style="font-size:12px;color:#888888;">Une question ? <a href="mailto:contact@bizfactory.fr" style="color:#a5b4fc;">contact@bizfactory.fr</a></p>
  </div>
</body></html>
```

---

## À ne pas faire

- Ne pas afficher de secret, de jeton ou d'URL d'activation complète dans un
  journal ou un message.
- Ne pas prétendre qu'un compte est « vérifié » sur la seule base d'une visite
  sur une route : la preuve vient de `email_confirmed_at` relu côté serveur.
- Ne pas ajouter de nombre d'inscrits, de témoignage ou de chiffre non autorisé.
- Ne pas réintroduire `bizfactory.ai` : domaine canonique `bizfactory.fr`.
