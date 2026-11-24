import { useState } from "react";
import type { FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Layers3, Plus, SlidersHorizontal, Sparkles } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase";
import { useProducts } from "../../lib/queries";
import { priceLine, useConversionOffers } from "../../lib/conversion";
import type { ConversionOffer, OfferKind } from "../../lib/conversion";
import { formatPrice } from "../../lib/utils";
import { invokeEdge } from "../../lib/edge";
import { Button } from "../../components/ui/button";

const kinds: Record<OfferKind, string> = {
  volume: "Remise sur quantité", cross_sell: "Produit complémentaire", sticky: "Bouton d’achat fixe",
  section: "Section de fiche produit", story: "Story vidéo",
};
const field = "w-full rounded-xl border border-foreground/15 bg-background px-3 py-2 text-sm";
const panel = "space-y-4 rounded-2xl border border-foreground/10 bg-foreground/[0.025] p-5";
const blank = { title: "", kind: "volume" as OfferKind, product_id: "", extra_product_id: "", min_quantity: 2, discount_percent: 10, body_text: "", video_url: "" };
type Draft = typeof blank;
type MerchantStore = { id: string; name: string; currency: string | null };

function OfferEditor({ store, owner }: { store: MerchantStore; owner: string }) {
  const cache = useQueryClient();
  const products = useProducts(store.id);
  const offers = useConversionOffers(store.id, owner);
  const [draft, setDraft] = useState<Draft>(blank);
  const [editing, setEditing] = useState<ConversionOffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [prompt, setPrompt] = useState("");
  const results = useQuery({ queryKey: ["conversion-results", store.id, owner], queryFn: async () => {
    const { data, error } = await supabase.rpc("conversion_volume_results", { p_store: store.id });
    if (error) throw error;
    return data as { offer_id: string; title: string; currency: string; orders_count: number; net_sales: number; savings: number }[];
  } });
  const active = (products.data || []).filter(p => p.status === "active");
  const product = active.find(p => p.id === draft.product_id);
  const extra = active.find(p => p.id === draft.extra_product_id);
  const preview: ConversionOffer = { ...draft, id: "", store_id: store.id, published: true };
  const money = (n: number) => formatPrice(n, store.currency || "EUR", "fr-FR");
  const volume = priceLine(draft.product_id, Number(product?.price || 0), draft.min_quantity, [preview], store.currency || "EUR");

  function reset() { setDraft(blank); setEditing(null); }
  async function suggest() {
    if (!product || prompt.trim().length < 3) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const idea = await invokeEdge<ConversionOffer>("conversion-suggest", { storeId: store.id, productId: product.id, prompt });
      setEditing(null);
      setDraft({ ...blank, title: idea.title, kind: idea.kind, product_id: product.id, extra_product_id: idea.extra_product_id || "",
        discount_percent: idea.discount_percent ?? 10, min_quantity: idea.min_quantity ?? 2 });
      setNotice("Suggestion prête à modifier et à enregistrer.");
    } catch (e) { setError(e instanceof Error ? e.message : "Suggestion indisponible."); }
    finally { setBusy(false); }
  }
  function edit(o: ConversionOffer) {
    setEditing(o);
    setError(""); setNotice("");
    setDraft({ title: o.title, kind: o.kind, product_id: o.product_id, body_text: o.body_text || "", video_url: o.video_url || "",
      extra_product_id: o.extra_product_id || "", min_quantity: o.min_quantity ?? 2, discount_percent: o.discount_percent ?? 10 });
  }
  async function persist(action: () => PromiseLike<{ error: { message: string; code?: string } | null }>, message: string) {
    setError(""); setNotice(""); setBusy(true);
    try {
      const result = await action();
      if (result.error) throw new Error(result.error.code === "23505" ? "Une offre identique est déjà publiée sur cet article." : result.error.message);
      await cache.invalidateQueries({ queryKey: ["conversion-offers", store.id] });
      reset(); setNotice(message);
    } catch (err) { setError(err instanceof Error ? err.message : "Enregistrement impossible."); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!product || !draft.title.trim() || (draft.kind === "cross_sell" && (!extra || extra.id === product.id))) return;
    const data = { store_id: store.id, title: draft.title.trim(), kind: draft.kind, product_id: product.id,
      body_text: draft.kind === "section" ? draft.body_text.trim() : null,
      video_url: draft.kind === "story" ? draft.video_url.trim() : null,
      extra_product_id: draft.kind === "cross_sell" ? draft.extra_product_id : null,
      min_quantity: draft.kind === "volume" ? draft.min_quantity : null,
      discount_percent: draft.kind === "volume" ? draft.discount_percent : null };
    void persist(() => (editing
      ? supabase.from("conversion_offers").update(data).eq("id", editing.id).eq("store_id", store.id)
      : supabase.from("conversion_offers").insert(data)).select("id").single(),
      editing ? "Modifications enregistrées." : "Brouillon enregistré.");
  }

  return <div className="space-y-6">
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <form className={panel} onSubmit={save}>
        <h2 className="flex items-center gap-2 font-semibold"><SlidersHorizontal size={17} />{editing ? "Modifier l’offre" : "Créer une offre"}</h2>
        <label className="block space-y-1"><span>Type d’offre</span><select className={field} value={draft.kind} onChange={e => setDraft({ ...draft, kind: e.target.value as OfferKind })}>
          {Object.entries(kinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label className="block space-y-1"><span>Texte affiché aux clients</span><input className={field} required maxLength={90} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Ex. Le duo découverte" /></label>
        <label className="block space-y-1"><span>Article concerné</span><select className={field} required value={draft.product_id} onChange={e => setDraft({ ...draft, product_id: e.target.value, extra_product_id: "" })}>
          <option value="">Choisir un article</option>{active.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        {draft.kind === "volume" && <div className="grid grid-cols-2 gap-3">
          <label>Quantité minimale<input className={field} type="number" min={2} max={100} required value={draft.min_quantity || ""} onChange={e => setDraft({ ...draft, min_quantity: Number(e.target.value) })} /></label>
          <label>Remise (%)<input className={field} type="number" min={1} max={90} required value={draft.discount_percent || ""} onChange={e => setDraft({ ...draft, discount_percent: Number(e.target.value) })} /></label></div>}
        {draft.kind === "cross_sell" && <label className="block space-y-1"><span>Article à proposer dans le panier</span><select className={field} required value={draft.extra_product_id} onChange={e => setDraft({ ...draft, extra_product_id: e.target.value })}>
          <option value="">Choisir le complément</option>{active.filter(p => p.id !== draft.product_id).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        {draft.kind === "section" && <label className="block">Texte de la section<textarea className={field} value={draft.body_text} required maxLength={2000} onChange={e => setDraft({ ...draft, body_text: e.target.value })} /></label>}
        {draft.kind === "story" && <label className="block">Lien HTTPS du fichier vidéo<input className={field} type="url" pattern="https://.+" placeholder="https://…/demonstration.mp4" required maxLength={1800} value={draft.video_url} onChange={e => setDraft({ ...draft, video_url: e.target.value })} /></label>}
        {products.isError && <p role="alert">Le catalogue est indisponible.</p>}
        {products.isSuccess && !active.length && <Link className="underline" to="/products">Ajouter un premier article actif</Link>}
        <div className="flex gap-3"><Button type="submit" disabled={busy || !active.length}>{editing ? "Enregistrer les modifications" : "Enregistrer le brouillon"}</Button>
        {editing && <Button type="button" variant="outline" onClick={reset}>Annuler</Button>}</div>
      </form>
      <div className={panel}>
        <h2 className="font-semibold">Aperçu client</h2>
        {product ? <div className="space-y-3 rounded-xl border border-teal-500/25 p-4">
          {product.image_url && <img className="h-24 w-24 rounded-lg object-cover" src={product.image_url} alt={product.name} />}
          <p className="text-sm opacity-70">{product.name}</p><h3 className="text-lg font-semibold">{draft.title || kinds[draft.kind]}</h3>
          {draft.kind === "volume" && <p>{draft.min_quantity} articles · {money(volume.total)} <span className="text-teal-500">−{draft.discount_percent} %</span></p>}
          {draft.kind === "cross_sell" && <p>{extra ? extra.name + " · " + money(extra.price) : "Choisis l’article complémentaire."}</p>}
          {draft.kind === "sticky" && <p>Ajouter au panier · {money(product.price)}</p>}
          {draft.kind === "section" && <p className="whitespace-pre-line">{draft.body_text}</p>}
          {draft.kind === "story" && draft.video_url.startsWith("https://") && <video controls playsInline preload="none" className="max-h-56 w-full" src={draft.video_url} />}
        </div> : <p className="text-sm opacity-65">Choisis un article pour voir l’offre dans la devise de ta boutique.</p>}
        <label className="block space-y-1"><span>Demander une offre à Bizia</span><input className={field} value={prompt} maxLength={600} onChange={e => setPrompt(e.target.value)} placeholder="Ex. Un lot de trois pour écouler mon stock" /></label>
        <Button variant="outline" disabled={busy || !product || prompt.trim().length < 3} onClick={suggest}><Sparkles size={15}/>Proposer une offre</Button>
      </div>
    </div>
    {error && <p role="alert" className="text-red-500">{error}</p>}
    {notice && <p role="status" className="text-teal-500">{notice}</p>}
    <section className={panel}><h2 className="font-semibold">Offres de la boutique</h2>
      {offers.isLoading && <p>Chargement…</p>}{offers.isError && <p role="alert">Impossible de charger les offres. <button onClick={() => offers.refetch()} className="underline">Réessayer</button></p>}
      {offers.isSuccess && !offers.data.length && <p className="text-sm opacity-65">Ta première offre apparaîtra ici après enregistrement.</p>}
      {offers.data?.map(o => <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-foreground/10 pt-3">
        <div><strong>{o.title}</strong><p className="text-sm opacity-65">{kinds[o.kind]} · {o.published ? "Publiée" : "Brouillon"}</p></div>
        <div className="flex gap-3"><button disabled={busy} onClick={() => edit(o)} className="text-sm underline">Modifier</button>
        <Button variant="outline" disabled={busy} onClick={() => persist(() => supabase.from("conversion_offers").update({ published: !o.published }).eq("id", o.id).eq("store_id", store.id).select("id").single(),
          o.published ? "Offre retirée de la vitrine." : "Offre publiée.")}>{o.published ? "Dépublier" : "Publier"}</Button>
        {o.published && <Link className="self-center text-sm underline" to={"/store/" + store.id + "/products/" + o.product_id}>Voir en boutique</Link>}</div>
      </div>)}
    </section>
    <section className={panel}><h2 className="font-semibold">Ventes avec remise · 30 derniers jours</h2>
      {results.isLoading && <p>Chargement…</p>}{results.isError && <p role="alert">Les ventes sont indisponibles. <button className="underline" onClick={() => results.refetch()}>Réessayer</button></p>}
      {results.isSuccess && !results.data.length && <p className="text-sm opacity-65">Aucune commande payée avec une remise sur quantité sur cette période.</p>}
      {results.data?.map(row => <div key={row.offer_id + row.currency} className="flex flex-wrap justify-between gap-2 border-t border-foreground/10 pt-2 text-sm">
        <strong>{row.title}</strong><span>{row.orders_count} commande(s) · {formatPrice(row.net_sales, row.currency, "fr-FR")} de ventes · {formatPrice(row.savings, row.currency, "fr-FR")} de remises</span>
      </div>)}</section>
  </div>;
}

export default function ConversionStudio() {
  const { user } = useAuth();
  const [selection, setSelection] = useState("");
  const stores = useQuery({ queryKey: ["conversion-stores", user?.id], enabled: !!user?.id, queryFn: async () => {
    const { data, error } = await supabase.from("stores").select("id,name,currency").eq("user_id", user!.id).order("name");
    if (error) throw error;
    return data as MerchantStore[];
  } });
  const store = stores.data?.find(s => s.id === selection) ?? stores.data?.[0];
  return <main className="mx-auto max-w-6xl space-y-6 p-4 sm:p-7">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><Layers3 className="mb-2 text-teal-500" /><h1 className="font-grotesk text-3xl font-bold">Studio de conversion</h1>
      <p className="mt-1 text-sm opacity-65">Crée des offres pour les fiches produit et le panier de ta boutique.</p></div>
      <Link className="flex items-center gap-2 text-sm underline" to="/ai-generator"><Sparkles size={16} />Créer une boutique avec l’IA</Link></header>
    {stores.isLoading && <p>Chargement des boutiques…</p>}
    {stores.isError && <p role="alert">Impossible de charger tes boutiques. <button className="underline" onClick={() => stores.refetch()}>Réessayer</button></p>}
    {stores.isSuccess && !store && <Link className="inline-flex items-center gap-2 underline" to="/ai-generator"><Plus size={16}/>Créer ma première boutique</Link>}
    {store && user && <><label className="block max-w-md space-y-1"><span>Boutique</span><select className={field} value={store.id} onChange={e => setSelection(e.target.value)}>
      {stores.data?.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><OfferEditor key={store.id} store={store} owner={user.id}/></>}
  </main>;
}
