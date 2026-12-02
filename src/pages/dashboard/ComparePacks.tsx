import React, { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Badge } from "../../components/ui/badge";
import { usePacks } from "../../lib/queries";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";

export default function ComparePacks() {
  const { t } = useTranslation();
  const { data: packs = [], isLoading, isError, refetch } = usePacks();
  const [selection, setSelection] = useState<string[] | null>(null);
  const preferred = ["pack_fashion", "pack_tech"]
    .filter((id) => packs.some((pack) => pack.id === id));
  const defaults = [...new Set([...preferred, ...packs.map((pack) => pack.id)])].slice(0, 2);
  const available = (selection ?? defaults).filter((id) => packs.some((pack) => pack.id === id));
  const selected = available.length ? available : defaults;
  const selectedPacks = selected.flatMap((id) => packs.filter((pack) => pack.id === id));

  const togglePack = (id: string) => {
    if (selected.includes(id)) {
      if (selected.length > 1) setSelection(selected.filter((p) => p !== id));
    } else {
      if (selected.length < 4) setSelection([...selected, id]);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="font-grotesk text-2xl font-bold">{t("compare.title")}</h1>
        <p className="text-foreground/50 text-sm mt-1">{t("compare.subtitle")}</p>
      </div>

      {isLoading ? <p role="status">Chargement des packs…</p>
        : isError ? <p role="alert">Impossible de charger les packs. <button type="button" className="underline" onClick={() => void refetch()}>Réessayer</button></p>
        : !selectedPacks.length ? <p>Aucun pack disponible à comparer.</p>
        : <>
      <div className="flex flex-wrap gap-2 mb-8">
        {packs.map((pack) => {
          const isSel = selected.includes(pack.id);
          return (
            <button
              key={pack.id}
              type="button"
              aria-pressed={isSel}
              onClick={() => togglePack(pack.id)}
              className={cn(
                "glass rounded-full px-4 py-2 text-sm transition-all flex items-center gap-2",
                isSel ? "border-purple-500 text-foreground" : "text-foreground/50 hover:text-foreground"
              )}
            >
              {isSel ? <Check className="w-3 h-3 text-purple-400" /> : <Plus className="w-3 h-3" />}
              {pack.name}
              {isSel && (
                <X className="w-3 h-3 text-foreground/50 hover:text-foreground" onClick={(e) => { e.stopPropagation(); togglePack(pack.id); }} />
              )}
            </button>
          );
        })}
        <span className="text-xs text-foreground/50 self-center ml-2">{t("compare.selected", { count: selected.length })}</span>
      </div>

      <div className="overflow-x-auto">
        <div className="grid gap-6 min-w-[700px]" style={{ gridTemplateColumns: `180px repeat(${selected.length}, 1fr)` }}>
          <div className="sticky left-0" />
          {selectedPacks.map((p) => {
            return (
              <div key={p.id} className="text-center">
                <GlassCard className="p-5 border-purple-500/30">
                  <Badge className="mb-2">{p.badge}</Badge>
                  <h3 className="font-grotesk font-semibold text-lg">{p.name}</h3>
                  <div className="text-2xl font-bold text-gradient my-2">{p.price} €</div>
                  <p className="text-xs text-foreground/50">{p.products_included} {t("compare.products")}</p>
                </GlassCard>
              </div>
            );
          })}

          {[
            { label: t("compare.niche"), get: (p: any) => p.niche },
            { label: t("compare.target_audience"), get: (p: any) => p.pack_data?.target_audience || "-" },
            { label: t("compare.pricing_strategy"), get: (p: any) => p.pack_data?.pricing_strategy || "-" },
          ].map((row) => (
            <React.Fragment key={row.label}>
              <div className="text-sm text-foreground/50 font-medium self-center py-3">{row.label}</div>
              {selectedPacks.map((pack) => (
                <div key={pack.id} className="text-sm text-center py-3 text-foreground/70">{row.get(pack)}</div>
              ))}
            </React.Fragment>
          ))}

          <div className="text-sm text-foreground/50 font-medium self-start pt-2">{t("compare.features")}</div>
          {selectedPacks.map((p) => {
            return (
              <div key={p.id} className="py-3">
                <ul className="space-y-2">
                  {(p.features ?? []).map((f: string) => (
                    <li key={f} className="flex items-center justify-center gap-1.5 text-xs text-foreground/60">
                      <Check className="w-3 h-3 text-purple-400" /> {f}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
        </>}
    </div>
  );
}

