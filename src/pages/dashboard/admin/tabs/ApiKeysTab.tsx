import { useEffect, useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { KeyRound, Plus, Ban, Copy, Check, Loader2, AlertCircle } from "lucide-react";
import { supabase } from "../../../../lib/supabase";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { Badge } from "../../../../components/ui/badge";
import { cn } from "../../../../lib/utils";
import type { ApiKey } from "../../../../lib/types";

/** Clé API opaque, générée côté navigateur avec une source aléatoire sûre. */
function generateApiKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `bf_live_${hex}`;
}

export const API_KEY_HASH_PREFIX = "bf_hash_";

/** Empreinte SHA-256 (Web Crypto) : le clair n'est jamais persisté. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Valeur stockée dans `api_keys.key` (colonne text existante, aucun changement
 * de schéma requis). La vérification côté serveur doit hacher la clé reçue
 * puis comparer l'empreinte ; elle ne doit jamais comparer le clair.
 */
export async function hashApiKey(rawKey: string): Promise<string> {
  return `${API_KEY_HASH_PREFIX}${await sha256Hex(rawKey)}`;
}

/**
 * Empreinte courte affichée dans la liste : ni clé claire, ni hash complet.
 * Les clés historiques stockées en clair sont masquées intégralement aussi.
 */
export function displayKeyFingerprint(storedKey: string): string {
  if (typeof storedKey !== "string" || !storedKey) return "••••••••";
  if (storedKey.startsWith(API_KEY_HASH_PREFIX)) {
    const hash = storedKey.slice(API_KEY_HASH_PREFIX.length, API_KEY_HASH_PREFIX.length + 8);
    return `${API_KEY_HASH_PREFIX}${hash}…`;
  }
  return `${storedKey.slice(0, 8)}••••••••`;
}

export default function ApiKeysTab() {
  const { toast } = useAdmin();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [name, setName] = useState("");
  const [permissions, setPermissions] = useState("read");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [lastCreatedKey, setLastCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from("api_keys")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error: err }) => {
        if (!active) return;
        if (err) {
          setError("Impossible de charger les clés API.");
        } else {
          setKeys((data ?? []) as ApiKey[]);
        }
        setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const handleCreate = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Donnez un nom à la clé.");
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const rawKey = generateApiKey();
      // On ne persiste que l'empreinte : le clair ne vit que dans cette session,
      // le temps que l'administrateur le copie une seule fois.
      const storedHash = await hashApiKey(rawKey);
      const perms = permissions === "read" ? ["read"] : permissions === "admin" ? ["read", "write", "admin"] : ["read", "write"];
      const { data, error: err } = await supabase
        .from("api_keys")
        .insert({ name: trimmed, key: storedHash, permissions: perms, enabled: true })
        .select("*")
        .single();
      if (err) {
        const msg = err.message || "Impossible de créer la clé API.";
        setError(msg);
        toast("error", "Création impossible", msg);
        return;
      }
      setKeys((prev) => [(data as ApiKey), ...prev]);
      setLastCreatedKey(rawKey);
      setName("");
      setCopied(false);
      toast("success", "Clé API créée !");
    } catch {
      const msg = "Impossible de générer l'empreinte de la clé.";
      setError(msg);
      toast("error", "Création impossible", msg);
    } finally {
      setCreating(false);
    }
  };

  const copyKey = async () => {
    if (!lastCreatedKey) return;
    try {
      await navigator.clipboard.writeText(lastCreatedKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("error", "Copie impossible", "Sélectionnez la clé et copiez-la manuellement.");
    }
  };

  const handleRevoke = async (id: string) => {
    setRevokingId(id);
    setError(null);
    const previous = keys;
    setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, enabled: false } : k)));
    const { error: err } = await supabase
      .from("api_keys")
      .update({ enabled: false })
      .eq("id", id);
    setRevokingId(null);
    if (err) {
      setKeys(previous);
      const msg = err.message || "Impossible de révoquer la clé.";
      setError(msg);
      toast("error", "Révocation impossible", msg);
      return;
    }
    toast("success", "Clé révoquée");
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <KeyRound className="w-5 h-5 text-purple-400" />
          <div>
            <h2 className="font-grotesk font-semibold text-foreground">Clés API</h2>
            <p className="text-xs text-foreground/60">Gérez les clés d'accès à l'API</p>
          </div>
        </div>

        <div className="space-y-4 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              placeholder="Nom de la clé (ex: Mon App)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="text-sm"
            />
            <select
              value={permissions}
              onChange={(e) => setPermissions(e.target.value)}
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
              aria-label="Permissions de la clé"
            >
              <option value="read">Lecture seule</option>
              <option value="read,write">Lecture + Écriture</option>
              <option value="admin">Administrateur</option>
            </select>
            <Button onClick={handleCreate} disabled={creating || loading}>
              {creating ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Plus className="w-4 h-4 mr-1" />}
              Créer une clé
            </Button>
          </div>
          {error && (
            <p className="flex items-center gap-2 text-xs text-red-400" role="alert">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {error}
            </p>
          )}
        </div>

        {/* La clé n'est affichée qu'une seule fois, au moment de sa création. */}
        {lastCreatedKey && (
          <div className="mb-6 p-3 rounded-lg border border-green-500/20 bg-green-500/5">
            <p className="text-xs text-green-400 mb-2">Copiez cette clé maintenant, elle ne sera plus affichée.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 min-w-0 text-xs font-mono text-foreground break-all">{lastCreatedKey}</code>
              <Button size="sm" variant="outline" onClick={copyKey} className="shrink-0 text-xs">
                {copied ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}
                {copied ? "Copiée" : "Copier"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => { setLastCreatedKey(null); setCopied(false); }}
                className="shrink-0 text-xs"
              >
                Masquer
              </Button>
            </div>
          </div>
        )}

        {/* Existing keys */}
        <h3 className="font-grotesk font-semibold text-foreground text-sm mb-3">Clés existantes</h3>
        {loading ? (
          <p className="text-foreground/60 text-sm text-center py-6 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Chargement…
          </p>
        ) : keys.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-6">Aucune clé API créée</p>
        ) : (
          <div className="space-y-2">
            {keys.map((k) => (
              <div key={k.id} className={cn(
                "flex items-center justify-between p-3 rounded-lg border transition-all",
                k.enabled ? "bg-foreground/[0.03] border-foreground/10" : "bg-red-500/5 border-red-500/10 opacity-60"
              )}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{k.name}</span>
                    <Badge className={cn("text-[10px]", k.enabled ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400")}>
                      {k.enabled ? "Active" : "Révoquée"}
                    </Badge>
                  </div>
                  <code className="text-xs font-mono text-purple-300/60 block truncate mt-0.5">{displayKeyFingerprint(k.key)}</code>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-foreground/50">Perms: {k.permissions.join(", ")}</span>
                    <span className="text-[10px] text-foreground/20">•</span>
                    <span className="text-[10px] text-foreground/50">{new Date(k.created_at).toLocaleDateString("fr-FR")}</span>
                  </div>
                </div>
                {k.enabled && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={revokingId === k.id}
                    className="text-xs text-red-400 border-red-500/30 hover:bg-red-500/10 shrink-0 ml-3"
                    onClick={() => handleRevoke(k.id)}
                  >
                    {revokingId === k.id ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Ban className="w-3 h-3 mr-1" />}
                    Révoquer
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}
