import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Search, Globe, ExternalLink, ShoppingBag, TrendingUp, Package, Store } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";
import { Input } from "../../../../components/ui/input";
import { api } from "../../../../lib/api/client";
import { ROOT_DOMAIN } from "../../../../lib/hostname";
import { cn } from "../../../../lib/utils";

const statusColors: Record<string, string> = {
  active: "text-green-400 bg-green-500/10 border-green-500/20",
  draft: "text-foreground/50 bg-foreground/5 border-foreground/10",
  paused: "text-red-400 bg-red-500/10 border-red-500/20",
};

export default function StoresTab() {
  const [stores, setStores] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.get<any[]>("/admin/stores");
        setStores(data);
      } catch (err) {
        console.error("Failed to load stores:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const filtered = stores.filter((s) =>
    !search || s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.subdomain?.toLowerCase().includes(search.toLowerCase()) ||
    s.user_email?.toLowerCase().includes(search.toLowerCase())
  );

  const deployed = stores.filter((s) => s.deploy_status === "deployed");
  const totalRevenue = stores.reduce((sum, s) => sum + (s.revenue || 0), 0);
  const totalOrders = stores.reduce((sum, s) => sum + (s.orders_count || 0), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <Store className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stores.length}</p>
              <p className="text-[11px] text-foreground/50">Total boutiques</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center">
              <Globe className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{deployed.length}</p>
              <p className="text-[11px] text-foreground/50">Déployées</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5 text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalOrders}</p>
              <p className="text-[11px] text-foreground/50">Commandes</p>
            </div>
          </div>
        </GlassCard>
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <p className="text-2xl font-bold">{totalRevenue.toLocaleString()} €</p>
              <p className="text-[11px] text-foreground/50">Revenu total</p>
            </div>
          </div>
        </GlassCard>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Rechercher par nom, sous-domaine ou email..."
          className="pl-10"
        />
      </div>

      {/* Table */}
      <div className="space-y-2">
        {filtered.length === 0 && (
          <p className="text-center text-foreground/60 text-sm py-10">Aucune boutique trouvée</p>
        )}
        {filtered.map((s, i) => (
          <m.div
            key={s.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.02 }}
          >
            <GlassCard className="p-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold text-[#c084fc] shrink-0"
                    style={{ background: s.primary_color || "#6366f1" }}
                  >
                    {(s.name || "S")[0].toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground truncate max-w-[200px]">{s.name}</p>
                      <Badge className={cn("text-[10px]", statusColors[s.status] || "text-foreground/50")}>{s.status}</Badge>
                      {s.deploy_status === "deployed" && (
                        <Badge className="text-[10px] bg-emerald-500/10 text-emerald-400 border-emerald-500/30">Déployé</Badge>
                      )}
                    </div>
                    <p className="text-xs text-foreground/60 truncate max-w-[300px]">
                      {s.subdomain}.{ROOT_DOMAIN}
                      {s.user_email && ` — ${s.user_email}`}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 text-xs text-foreground/50">
                  <span title="Produits"><Package className="w-3 h-3 inline mr-1" />{s.products_count}</span>
                  <span title="Commandes"><ShoppingBag className="w-3 h-3 inline mr-1" />{s.orders_count}</span>
                  <span title="Revenu"><TrendingUp className="w-3 h-3 inline mr-1" />{(s.revenue || 0).toLocaleString()} {s.currency || "€"}</span>
                  {s.deploy_url && (
                    <a href={s.deploy_url} target="_blank" rel="noopener noreferrer" className="text-purple-400 hover:text-purple-300">
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </GlassCard>
          </m.div>
        ))}
      </div>
    </m.div>
  );
}

