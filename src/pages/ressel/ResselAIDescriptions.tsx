import { useState } from "react";
import { m } from "framer-motion";
import { Sparkles, FileText, AlertCircle, CheckCircle2, Server } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { supabase } from "../../lib/supabase";
import {
  useCreateResselAiDescription,
  useResselAiDescriptions,
  useResselProducts,
} from "../../lib/queries";

// La génération est 100 % côté serveur : aucune clé OpenAI n'est lue ici.
const API_URL = import.meta.env.VITE_API_URL || "";

const tones = [
  { key: "professional", label: "Professionnel", dbValue: "professionnel" },
  { key: "casual", label: "Décontracté", dbValue: "décontracté" },
  { key: "persuasive", label: "Persuasif", dbValue: "persuasif" },
  { key: "luxury", label: "Luxe", dbValue: "luxe" },
];

function buildUserPrompt(name: string, description: string, toneLabel: string) {
  return `Nom du produit : ${name}\nDescription fournie par le marchand : ${description}\nTon souhaité : ${toneLabel}\nRédige une fiche produit claire et attractive (titre, arguments, bénéfices).`;
}

/** Récupère le JWT Supabase courant : la fonction l'exige pour facturer l'appel. */
async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error("Vous devez être connecté pour préparer une fiche avec Bizia.");
  }
  return token;
}

/**
 * Appel réel à la Edge Function Bizia. Aucun résultat simulé : si le service
 * n'est pas configuré ou échoue, une erreur est renvoyée et affichée.
 */
async function prepareDescriptionDraft(
  name: string,
  description: string,
  tone: string,
): Promise<string> {
  if (!API_URL) {
    throw new Error("VITE_API_URL n'est pas configuré : le service Bizia est indisponible.");
  }
  const token = await getAccessToken();

  const response = await fetch(`${API_URL.replace(/\/$/, "")}/ressel-ai-description`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ name, description, tone }),
  });

  const raw = await response.text().catch(() => "");
  let data: any = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    /* réponse non JSON : on se rabat sur le texte brut ci-dessous */
  }

  if (!response.ok) {
    const detail = data?.error || raw.slice(0, 200);
    throw new Error(
      `Le service Bizia a refusé la demande (${response.status}). ${detail}`.trim(),
    );
  }

  const text = data?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Le service Bizia n'a renvoyé aucun texte. Réessayez.");
  }
  return text.trim();
}

export default function ResselAIDescriptions() {
  const [selectedProductId, setSelectedProductId] = useState("");
  const [productName, setProductName] = useState("");
  const [originalDesc, setOriginalDesc] = useState("");
  const [tone, setTone] = useState("professional");
  const [generated, setGenerated] = useState("");
  const [lastPrompt, setLastPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");

  const createDraft = useCreateResselAiDescription();
  const { data: drafts, isLoading: draftsLoading } = useResselAiDescriptions();
  const { data: products = [] } = useResselProducts();

  const selectedTone = tones.find((item) => item.key === tone) ?? tones[0];
  const canGenerate = Boolean(selectedProductId && productName.trim() && originalDesc.trim());

  const handleProductChange = (id: string) => {
    setSelectedProductId(id);
    const product = (products as any[]).find((p) => p.id === id);
    if (product) {
      setProductName(product.name || "");
      setOriginalDesc(
        [product.category, product.platform].filter(Boolean).join(" • "),
      );
    }
    setGenerated("");
    setError("");
    setCopyStatus("");
    setSaveSuccess("");
    setSaveError("");
  };

  const handleGenerate = async () => {
    if (!canGenerate) return;
    setGenerating(true);
    setError("");
    setCopyStatus("");
    setSaveSuccess("");
    setSaveError("");
    const prompt = buildUserPrompt(productName.trim(), originalDesc.trim(), selectedTone.label);
    try {
      const text = await prepareDescriptionDraft(
        productName.trim(),
        originalDesc.trim(),
        selectedTone.dbValue,
      );
      setGenerated(text);
      setLastPrompt(prompt);
    } catch (err: any) {
      setGenerated("");
      setError(err?.message || "Une erreur est survenue lors de la préparation du brouillon.");
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated);
      setCopyStatus("Fiche copiée dans le presse-papiers.");
    } catch {
      setCopyStatus("Copie automatique impossible : sélectionnez le texte manuellement.");
    }
  };

  const handleSaveDraft = async () => {
    if (!generated.trim() || !selectedProductId) return;
    setSaveError("");
    setSaveSuccess("");
    try {
      await createDraft.mutateAsync({
        product_id: selectedProductId,
        product_name: productName.trim(),
        tone: selectedTone.dbValue,
        language: "fr",
        prompt: lastPrompt || buildUserPrompt(productName.trim(), originalDesc.trim(), selectedTone.label),
        description: generated,
        status: "draft",
      });
      setSaveSuccess("Brouillon enregistré. Rien n'a été publié.");
    } catch (err: any) {
      setSaveError(`Enregistrement impossible : ${err?.message || "erreur inconnue"}`);
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-grotesk text-xl font-bold text-foreground">Fiches produit — Bizia</h2>
          <p className="text-foreground/60 text-sm mt-1 max-w-2xl">
            Bizia prépare un brouillon de fiche produit. Vous devez le relire et le modifier avant toute publication : rien n'est publié automatiquement.
          </p>
        </div>
        <Button onClick={handleGenerate} disabled={generating || !canGenerate}>
          <Sparkles /> Générer
        </Button>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.06] px-4 py-3 text-xs text-sky-300">
        <Server className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          La génération est effectuée côté serveur via la fonction Bizia, avec votre session Supabase. Aucune clé API n'est exposée dans le navigateur.
        </span>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <GlassCard className="p-6">
          <h3 className="font-grotesk font-semibold text-foreground mb-4">Saisie</h3>
          <div className="space-y-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">
                Produit du catalogue <span className="text-amber-400">(obligatoire)</span>
              </label>
              <select
                value={selectedProductId}
                onChange={(e) => handleProductChange(e.target.value)}
                className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50"
              >
                <option value="">Sélectionnez un produit…</option>
                {(products as any[]).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {(products as any[]).length === 0 && (
                <p className="text-[10px] text-amber-400/80 mt-1">
                  Aucun produit dans le catalogue. Ajoutez-en un dans « Produits » ou via l'import CSV.
                </p>
              )}
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Nom du produit</label>
              <input
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Ex : Montre connectée sport"
                className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:border-emerald-500/50"
              />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">
                Description originale <span className="text-foreground/40">(pré-remplie, modifiable)</span>
              </label>
              <textarea
                value={originalDesc}
                onChange={(e) => setOriginalDesc(e.target.value)}
                rows={4}
                className="w-full rounded-lg bg-foreground/5 border border-foreground/10 px-3 py-2 text-sm text-foreground focus:border-emerald-500/50"
                placeholder="Décrivez brièvement votre produit..."
              />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Ton</label>
              <div className="flex gap-2">
                {tones.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => setTone(item.key)}
                    className={cn(
                      "px-3 py-1.5 rounded text-[10px] font-medium transition-all",
                      tone === item.key
                        ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                        : "bg-foreground/5 text-foreground/50 hover:text-foreground border border-transparent",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <Button onClick={handleGenerate} disabled={generating || !canGenerate} className="w-full">
              {generating ? "Préparation en cours..." : "Préparer le brouillon"}
            </Button>
            {!selectedProductId && (
              <p className="text-[10px] text-foreground/40">
                Choisissez un produit réel : le brouillon sera enregistré avec son identifiant.
              </p>
            )}
          </div>
        </GlassCard>

        <GlassCard className="p-6">
          <h3 className="font-grotesk font-semibold text-foreground mb-1">Brouillon — à relire avant publication</h3>
          <p className="text-[11px] text-foreground/50 mb-4">Modifiez directement le texte ci-dessous : seule votre version corrigée sera enregistrée.</p>
          {generating ? (
            <div className="flex items-center gap-3 rounded-xl bg-foreground/5 border border-foreground/10 p-4 min-h-[220px] text-sm text-foreground/60">
              <div className="w-5 h-5 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
              Préparation du brouillon par Bizia en cours...
            </div>
          ) : (
            <textarea
              value={generated}
              onChange={(e) => { setGenerated(e.target.value); setCopyStatus(""); }}
              rows={11}
              disabled={!generated}
              placeholder="Le brouillon préparé apparaîtra ici. Vous pourrez le modifier avant de l'enregistrer."
              className="w-full rounded-xl bg-foreground/5 border border-foreground/10 px-3 py-2 text-sm text-foreground placeholder:text-foreground/40 focus:border-emerald-500/50 disabled:opacity-60 resize-y"
            />
          )}

          {error && (
            <p className="mt-3 text-xs text-red-400 rounded-lg bg-red-500/10 border border-red-500/20 px-3 py-2 flex items-start gap-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {error}
            </p>
          )}

          {generated && (
            <div className="mt-4 flex flex-col gap-2">
              <div className="flex gap-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={handleCopy}>
                  <FileText className="w-3 h-3 mr-1" /> Copier
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleSaveDraft}
                  disabled={createDraft.isPending || !selectedProductId}
                >
                  {createDraft.isPending ? "Enregistrement..." : "Enregistrer le brouillon"}
                </Button>
              </div>
              {copyStatus && <p className="text-[11px] text-foreground/50">{copyStatus}</p>}
              {saveSuccess && (
                <p className="flex items-center gap-1.5 text-[11px] text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {saveSuccess}
                </p>
              )}
              {saveError && <p className="text-[11px] text-red-400">{saveError}</p>}
              <p className="text-[10px] text-foreground/40">
                Enregistré avec le statut « brouillon », lié au produit sélectionné. Aucune publication automatique.
              </p>
            </div>
          )}
        </GlassCard>
      </div>

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-4">Brouillons enregistrés</h3>
        {draftsLoading ? (
          <p className="text-sm text-foreground/50">Chargement des brouillons...</p>
        ) : !drafts || drafts.length === 0 ? (
          <p className="text-sm text-foreground/50">Aucun brouillon enregistré pour le moment.</p>
        ) : (
          <ul className="space-y-2">
            {drafts.map((draft: any) => (
              <li key={draft.id} className="flex items-center justify-between gap-3 rounded-lg bg-foreground/[0.03] border border-foreground/5 px-3 py-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{draft.product_name || "Produit sans nom"}</p>
                  <p className="text-[10px] text-foreground/50 truncate">{draft.description}</p>
                  {draft.product_id && (
                    <p className="text-[9px] text-foreground/30 truncate" title={draft.product_id}>
                      Produit lié : {draft.product_id}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-foreground/5 text-foreground/60 border border-foreground/10">{draft.status}</span>
                  <p className="text-[10px] text-foreground/40 mt-1">{draft.tone}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </GlassCard>
    </m.div>
  );
}
