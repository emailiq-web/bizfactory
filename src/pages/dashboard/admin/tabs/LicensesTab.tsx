import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { useGenerateLicenseKey } from "../../../../lib/queries";
import { m } from "framer-motion";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { GlassCard } from "../../../../components/GlassCard";
import { Input } from "../../../../components/ui/input";
import { cn } from "../../../../lib/utils";
import { Plus, Copy, Check, FileText } from "lucide-react";

export default function LicensesTab() {
  const { t, licenses, revokeLicense } = useAdmin();
  const generate = useGenerateLicenseKey();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ plan: "starter", plan_label: "Starter", price_paid: 0, is_lifetime: false });
  const [copied, setCopied] = useState<string | null>(null);

  const total = licenses.length;
  const active = licenses.filter((l) => l.status === "active" || l.status === "available").length;
  const pending = licenses.filter((l) => l.status === "pending").length;
  const revoked = licenses.filter((l) => l.status === "revoked").length;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await generate.mutateAsync(form);
      setShowForm(false);
      setForm({ plan: "starter", plan_label: "Starter", price_paid: 0, is_lifetime: false });
    } catch {
      // silent
    }
  };

  const handleExportCSV = () => {
    const headers = ["ID","Clé","Plan","Label","Prix (€)","Lifetime","Statut","Activé le","Activé par"];
    const rows = licenses.map((lic: any) => [
      lic.id,
      lic.key,
      lic.plan,
      lic.plan_label,
      lic.price_paid,
      lic.is_lifetime ? "oui" : "non",
      lic.status,
      lic.activated_at || "",
      lic.activated_by || "",
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "licences-bizfactory.csv");
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-grotesk font-semibold text-foreground">Clés de licence</h2>
          <p className="text-xs text-foreground/50">Générez, exportez et gérez les clés de licence BizFactory.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handleExportCSV} className="text-xs">
            <FileText className="w-3.5 h-3.5 mr-1" /> Exporter CSV
          </Button>
          <Button size="sm" onClick={() => setShowForm(!showForm)}>
            <Plus className="w-4 h-4 mr-1" /> Générer
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
          <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Total</p>
          <p className="text-xl font-bold text-foreground">{total}</p>
        </div>
        <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
          <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Actives</p>
          <p className="text-xl font-bold text-green-400">{active}</p>
        </div>
        <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
          <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">En attente</p>
          <p className="text-xl font-bold text-amber-400">{pending}</p>
        </div>
        <div className="p-4 bg-[#0a0912]/30 rounded-xl border border-[#ffffff10]">
          <p className="text-xs text-foreground/50 uppercase tracking-wider mb-1">Révoquées</p>
          <p className="text-xl font-bold text-red-400">{revoked}</p>
        </div>
      </div>

      {showForm && (
        <GlassCard className="p-4">
          <form onSubmit={handleGenerate} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Plan (id)</label>
              <Input value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value })} placeholder="starter" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Label</label>
              <Input value={form.plan_label} onChange={(e) => setForm({ ...form, plan_label: e.target.value })} placeholder="Starter" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Prix payé (€)</label>
              <Input type="number" value={form.price_paid} onChange={(e) => setForm({ ...form, price_paid: Number(e.target.value) })} />
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2 text-xs text-foreground/60 cursor-pointer">
                <input type="checkbox" checked={form.is_lifetime} onChange={(e) => setForm({ ...form, is_lifetime: e.target.checked })} className="rounded border-foreground/20" /> Lifetime
              </label>
              <Button type="submit" size="sm" disabled={generate.isPending}>{generate.isPending ? "..." : "Générer"}</Button>
            </div>
          </form>
        </GlassCard>
      )}

      {licenses.length === 0 && <p className="text-foreground/60 text-sm text-center py-10">{t("admin.no_licenses")}</p>}
      {licenses.map((lic: any) => (
        <GlassCard key={lic.id} className="p-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2">
                <code className="text-sm font-mono text-purple-300">{lic.key}</code>
                <button onClick={() => copyKey(lic.key)} className="text-foreground/50 hover:text-foreground">
                  {copied === lic.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <Badge className={cn("text-[10px]", lic.status === "available" || lic.status === "active" ? "bg-green-500/10 text-green-400" : lic.status === "pending" ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400")}>
                  {lic.status}
                </Badge>
              </div>
              <p className="text-xs text-foreground/60 mt-0.5">
                {lic.plan_label} — ${lic.price_paid} {lic.is_lifetime ? "(lifetime)" : ""}
                {lic.activated_by && ` — ${lic.activated_by}`}
              </p>
              {lic.is_lifetime ? (
                <span className="text-[10px] text-green-400 bg-green-500/10 border border-green-500/20 rounded px-2 py-0.5">Lifetime</span>
              ) : lic.expires_at ? (
                <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-0.5">
                  Expire {new Date(lic.expires_at).toLocaleDateString("fr-FR")}
                </span>
              ) : null}
            </div>
            {lic.status !== "revoked" && (
              <Button size="sm" variant="outline" className="text-xs text-red-400 border-red-500/30 hover:bg-red-500/10" onClick={() => revokeLicense(lic.id)}>
                {t("admin.revoke")}
              </Button>
            )}
          </div>
        </GlassCard>
      ))}
    </m.div>
  );
}
