# Déploiement des Edge Functions + secrets BizFactory.
# Aucun secret n'est écrit dans ce fichier : ils sont lus depuis les variables
# d'environnement de votre session.
#
# Usage (PowerShell) :
#   $env:SUPABASE_ACCESS_TOKEN = "sbp_..."
#   $env:RESEND_API_KEY        = "re_..."
#   $env:STRIPE_SECRET_KEY     = "sk_..."
#   $env:STRIPE_WEBHOOK_SECRET = "whsec_..."
#   $env:STRIPE_STARTER_PRICE_ID    = "price_..."
#   $env:STRIPE_PRO_PRICE_ID        = "price_..."
#   $env:STRIPE_ENTERPRISE_PRICE_ID = "price_..."
#   $env:OPENAI_API_KEY        = "sk-..."
#   $env:PUBLIC_APP_URL        = "http://localhost:5173"   # origine réelle, sans slash final
#   .\supabase\setup\deploy-functions.ps1

$ErrorActionPreference = "Stop"
$projectRef = "cxjjvedlfalkrtmghiqr"

function Require-Var([string]$name) {
  $value = [Environment]::GetEnvironmentVariable($name)
  if ([string]::IsNullOrWhiteSpace($value)) {
    throw "Variable d'environnement manquante : $name"
  }
  return $value
}

Require-Var "SUPABASE_ACCESS_TOKEN" | Out-Null

supabase link --project-ref $projectRef

$functions = @(
  "admin-2fa-secure",
  # Les deux chemins webhook exécutent le même traitement durci : on déploie
  # les deux pour qu'un ancien endpoint Stripe restant ne serve pas l'ancien code.
  "stripe-webhook-secure",
  "stripe-webhook",
  "create-payment-intent",
  "confirm-payment",
  "stripe-checkout",
  "activate-license",
  # Les deux fonctions email restent déployées mais sont désormais durcies
  # (JWT + quota + opération en liste blanche + templates serveur). Toute
  # désactivation live est MANUELLE (Dashboard Supabase / supabase functions delete) :
  # on évite ainsi qu'un ancien endpoint continue à servir l'ancien code.
  "send-email-secure",
  "bizia-generate-store",
  "bizia-generate-image",
  "ressel-ai-description",
  "ressel-vinted-sync",
  # Confirmation d'inscription waitlist : anonyme, mais IP hashée + limite de
  # débit + contrôle que l'adresse existe dans waitlist_entries.
  "waitlist-welcome",
  "place-order",
  "storefront",
  "conversion-suggest",
  "builder-sandbox",
  "builder-deploy",
  "admin-totp",
  "admin-verify",
  "send-email",
  "aliexpress-fetch"
)

foreach ($fn in $functions) {
  Write-Host "Déploiement de $fn..."
  supabase functions deploy $fn
}

# Secrets indispensables (RESEND_API_KEY = code 2FA du bouton bêta admin).
# Les valeurs SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY sont
# injectées automatiquement par Supabase : ne pas les redéfinir ici.

$resend = Require-Var "RESEND_API_KEY"
$from = "BizFactory <onboarding@bizfactory.fr>"
supabase secrets set "RESEND_API_KEY=$resend" "FROM_EMAIL=$from"

# Destinataire fixe des alertes admin (template serveur admin_license_alert).
# Optionnel : sans lui, l'envoi échoue fermé (503) au lieu de retomber sur une
# adresse fournie par le client. Aucune valeur par défaut n'est inventée.
$adminEmail = [Environment]::GetEnvironmentVariable("ADMIN_NOTIFICATION_EMAIL")
if ($adminEmail) {
  supabase secrets set "ADMIN_NOTIFICATION_EMAIL=$adminEmail"
} else {
  Write-Warning "ADMIN_NOTIFICATION_EMAIL non défini : l'opération email admin_license_alert répondra 503."
}

$stripeKey = [Environment]::GetEnvironmentVariable("STRIPE_SECRET_KEY")
$webhookSecret = [Environment]::GetEnvironmentVariable("STRIPE_WEBHOOK_SECRET")
if ($stripeKey -and $webhookSecret) {
  supabase secrets set "STRIPE_SECRET_KEY=$stripeKey" "STRIPE_WEBHOOK_SECRET=$webhookSecret"
}

$priceIds = @(
  "STRIPE_STARTER_PRICE_ID",
  "STRIPE_PRO_PRICE_ID",
  "STRIPE_ENTERPRISE_PRICE_ID"
) | ForEach-Object { [Environment]::GetEnvironmentVariable($_) }

if (($priceIds | Where-Object { $_ }).Count -eq 3) {
  supabase secrets set "STRIPE_STARTER_PRICE_ID=$($priceIds[0])" `
    "STRIPE_PRO_PRICE_ID=$($priceIds[1])" `
    "STRIPE_ENTERPRISE_PRICE_ID=$($priceIds[2])"
}

$openai = [Environment]::GetEnvironmentVariable("OPENAI_API_KEY")
if ($openai) {
  supabase secrets set "OPENAI_API_KEY=$openai" "OPENAI_MODEL=gpt-4o-mini"
}

# Origine publique réelle : place-order et stripe-checkout en ont besoin pour
# construire les URL de retour (503 app_url_missing sinon). Aucune valeur par défaut
# n'est injectée : l'opérateur fournit l'origine de son environnement.
$appUrl = [Environment]::GetEnvironmentVariable("PUBLIC_APP_URL")
if ($appUrl) {
  supabase secrets set "PUBLIC_APP_URL=$appUrl"
} else {
  Write-Warning "PUBLIC_APP_URL non défini : place-order et stripe-checkout répondront 503 app_url_missing."
}

Write-Host "Terminé. Vérifiez les secrets dans Dashboard > Edge Functions > Secrets."
