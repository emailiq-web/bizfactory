/**
 * Marqueur local des inscriptions e-mail encore non confirmées.
 *
 * Tant que l'adresse n'est pas confirmée, Supabase ne crée aucune session : au
 * moment du clic sur le lien reçu par e-mail, le navigateur n'a donc plus
 * aucune trace du compte. Ce marqueur comble ce trou pour reconnaître la
 * transition réelle vers un e-mail confirmé et n'envoyer l'e-mail applicatif
 * « adresse confirmée » qu'une seule fois.
 *
 * Il ne constitue jamais une preuve : `send-email-secure` revérifie
 * `email_confirmed_at` depuis le JWT avant tout envoi. Un marqueur falsifié ne
 * permet donc rien de plus que de se voir adresser un e-mail à soi-même.
 */

const STORAGE_KEY = "bf_pending_email_confirmation";
const MAX_IDS = 10;

export const PENDING_CONFIRMATION_STORAGE_KEY = STORAGE_KEY;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Navigation privée ou stockage refusé : l'e-mail de confirmation
    // applicatif sera simplement omis, jamais l'inverse.
    return null;
  }
}

/** Identifiants mémorisés, du plus ancien au plus récent. */
export function readPendingConfirmationIds(): string[] {
  const store = storage();
  if (!store) return [];
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((id): id is string => typeof id === "string" && id.length > 0)
      .slice(-MAX_IDS);
  } catch {
    return [];
  }
}

/** Mémorise un compte créé par e-mail et pas encore confirmé. */
export function rememberPendingConfirmation(id: string): void {
  const store = storage();
  if (!store || !id) return;
  const ids = readPendingConfirmationIds().filter((existing) => existing !== id);
  ids.push(id);
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(ids.slice(-MAX_IDS)));
  } catch {
    // Quota ou stockage bloqué : on préfère ne pas envoyer d'e-mail.
  }
}

/** Vrai la première fois seulement : l'identifiant est consommé. */
export function consumePendingConfirmation(id: string): boolean {
  const store = storage();
  if (!store || !id) return false;
  const ids = readPendingConfirmationIds();
  if (!ids.includes(id)) return false;
  const remaining = ids.filter((existing) => existing !== id);
  try {
    if (remaining.length === 0) store.removeItem(STORAGE_KEY);
    else store.setItem(STORAGE_KEY, JSON.stringify(remaining));
  } catch {
    return false;
  }
  return true;
}
