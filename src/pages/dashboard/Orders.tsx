import { useState, useEffect, useCallback } from "react";
import { m } from "framer-motion";
import { ShoppingCart, Search, Eye, Clock, CheckCircle, Truck, XCircle } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Input } from "../../components/ui/input";
import { Select } from "../../components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { supabase } from "../../lib/supabase";
import { transitionStoreOrder } from "../../lib/storeCatalog";
import { formatPrice, cn } from "../../lib/utils";
import { computeMargin, paymentFee } from "../../lib/margin";
import { sumPaidOrders } from "../../lib/paidSales";
import { useTranslation } from "../../lib/i18n";

const statusConfig: Record<string, { label: string; color: string; icon: any }> = {
  pending: { label: "Pending", color: "text-yellow-400 bg-yellow-500/10 border-yellow-500/20", icon: Clock },
  confirmed: { label: "Confirmed", color: "text-purple-400 bg-purple-500/10 border-purple-500/20", icon: CheckCircle },
  shipped: { label: "Shipped", color: "text-purple-400 bg-purple-500/10 border-purple-500/20", icon: Truck },
  delivered: { label: "Delivered", color: "text-green-400 bg-green-500/10 border-green-500/20", icon: CheckCircle },
  cancelled: { label: "Cancelled", color: "text-red-400 bg-red-500/10 border-red-500/20", icon: XCircle },
};

const paymentStatusLabel: Record<string, string> = {
  paid: "Payée",
  pending: "En attente de paiement",
  failed: "Paiement échoué",
  refunded: "Remboursée",
  cancelled: "Paiement annulé",
};

/**
 * Marge d'une commande, calculée depuis les données enregistrées lors de la
 * vente. Aucun chiffre n'est inventé : si un coût d'achat manque, le net est
 * signalé comme non calculable plutôt que d'afficher un faux bénéfice.
 */
function orderMargin(order: any) {
  const items: any[] = Array.isArray(order.items) ? order.items : [];
  const allCostsKnown = items.length > 0 && items.every(
    (i) => i.cost_price != null && Number.isFinite(Number(i.cost_price)),
  );
  const productCost = allCostsKnown
    ? items.reduce((sum, i) => sum + Number(i.cost_price) * Number(i.quantity || 1), 0)
    : null;

  return computeMargin({
    revenue: Number(order.total) || 0,
    productCost,
    // Le coût réel d'expédition supporté par le vendeur n'est pas enregistré.
    shippingCost: null,
    // En mode test, les frais de paiement sont une estimation.
    fees: paymentFee(Number(order.total) || 0),
    feeLabel: "Frais de paiement (estimés, mode test)",
  });
}

export default function Orders() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [loadError, setLoadError] = useState("");
  const [statusError, setStatusError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const { data, error } = await supabase.from("orders").select("*");
      if (error) throw error;
      setOrders(data || []);
    } catch {
      setLoadError("Impossible de charger les commandes. Vérifiez votre connexion puis réessayez.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadOrders(); }, [loadOrders]);

  const filtered = orders.filter((o) => {
    if (search && !o.customer_name.toLowerCase().includes(search.toLowerCase()) && !o.customer_email.toLowerCase().includes(search.toLowerCase())) return false;
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    return true;
  });

  const updateStatus = async (
    id: string,
    status: "pending" | "confirmed" | "shipped" | "delivered" | "cancelled" | "refunded",
  ) => {
    if (saving) return;
    setSaving(true);
    setStatusError("");
    try {
      const result = await transitionStoreOrder(id, status);
      const data = result.order as Record<string, unknown> | null;
      if (!data || typeof data !== "object" || !("id" in data)) throw new Error("order_missing");
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...data } : o)));
      setSelectedOrder((prev: any) => (prev?.id === id ? { ...prev, ...data } : prev));
    } catch (err: any) {
      const code = String(err?.code || err?.message || "");
      if (code === "refund_not_confirmed") {
        setStatusError("Remboursement impossible depuis le suivi : le paiement n'est pas confirmé comme remboursé par Stripe.");
      } else if (code === "invalid_status") {
        setStatusError("Statut invalide.");
      } else if (code === "order_not_found") {
        setStatusError("Commande introuvable.");
      } else {
        setStatusError("Le statut n'a pas pu être enregistré. Réessayez.");
      }
    } finally {
      setSaving(false);
    }
  };

  const totalRevenue = sumPaidOrders(orders);
  const counts = { pending: 0, confirmed: 0, shipped: 0, delivered: 0 };
  orders.forEach((o) => { if (counts[o.status as keyof typeof counts] !== undefined) counts[o.status as keyof typeof counts]++; });

  const statCards = [
    { label: t("orders.pending"), value: counts.pending, color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" },
    { label: t("orders.confirmed"), value: counts.confirmed, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
    { label: t("orders.shipped"), value: counts.shipped, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
    { label: t("orders.delivered"), value: counts.delivered, color: "text-green-400", bg: "bg-green-500/10 border-green-500/20" },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="font-grotesk text-2xl font-bold">{t("orders.title")}</h1>
          <p className="text-foreground/50 text-sm mt-1">{orders.length} {t("orders.count")} • {formatPrice(totalRevenue)} {t("orders.total")}</p>
        </div>
      </div>

      {loadError && <div role="alert" className="mb-4 rounded-xl border border-red-500/30 p-4 text-sm text-red-300">{loadError} <button type="button" onClick={() => void loadOrders()} className="underline">Réessayer</button></div>}
      {loading && <p role="status" className="mb-4 text-sm text-foreground/60">Chargement des commandes…</p>}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statCards.map((s, i) => (
          <m.div key={s.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
            <GlassCard className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground/50">{s.label}</span>
                <span className={cn("text-xs px-2 py-0.5 rounded-full", s.bg, s.color)}>{s.value}</span>
              </div>
              <div className={cn("text-2xl font-bold mt-1", s.color)}>{s.value}</div>
            </GlassCard>
          </m.div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 mb-6">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/20" />
          <Input placeholder={t("orders.search_placeholder")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36">
          <option value="all">{t("orders.all_status")}</option>
          {Object.entries(statusConfig).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </Select>
      </div>

      {/* Table */}
      <GlassCard className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/5 text-foreground/60 text-xs uppercase tracking-wider">
                <th className="text-left p-4 font-medium">{t("orders.customer")}</th>
                <th className="text-left p-4 font-medium">{t("orders.date")}</th>
                <th className="text-left p-4 font-medium">{t("orders.total")}</th>
                <th className="text-left p-4 font-medium">{t("orders.status")}</th>
                <th className="text-left p-4 font-medium">Paiement</th>
                <th className="text-right p-4 font-medium">{t("orders.actions")}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o, i) => {
                const sc = statusConfig[o.status] || statusConfig.pending;
                const Icon = sc.icon;
                return (
                  <m.tr
                    key={o.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-foreground/5 last:border-0 hover:bg-foreground/[0.02] transition-colors"
                  >
                    <td className="p-4">
                      <div>
                        <p className="font-medium">{o.customer_name}</p>
                        <p className="text-xs text-foreground/60">{o.customer_email}</p>
                      </div>
                    </td>
                    <td className="p-4 text-foreground/50">
                      {o.created_at
                        ? new Date(o.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })
                        : "—"}
                    </td>
                    <td className="p-4 font-semibold">{formatPrice(o.total)}</td>
                    <td className="p-4">
                      <span className={cn("inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full", sc.color)}>
                        <Icon className="w-3 h-3" /> {sc.label}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={cn(
                        "inline-flex items-center text-xs px-2 py-0.5 rounded-full",
                        o.payment_status === "paid" ? "text-emerald-400 bg-emerald-500/10"
                          : o.payment_status === "refunded" ? "text-red-400 bg-red-500/10"
                          : "text-amber-400 bg-amber-500/10",
                      )}>
                        {paymentStatusLabel[o.payment_status] || "Statut inconnu"}
                        {o.payment_mode === "test" && " (test)"}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="p-1.5 rounded-lg hover:bg-foreground/10 text-foreground/60 hover:text-foreground transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </m.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && !loadError && filtered.length === 0 && (
          <div className="text-center py-12 text-foreground/50">
            <ShoppingCart className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm">{t("orders.no_orders")}</p>
          </div>
        )}
      </GlassCard>

      {/* Detail Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={(o) => !o && setSelectedOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{t("orders.details_title")}</DialogTitle></DialogHeader>
          {selectedOrder && (
            <div className="space-y-4">
              <div className="glass rounded-xl p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-foreground/50 text-sm">{t("orders.customer")}</span>
                  <span className="text-sm font-medium">{selectedOrder.customer_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground/50 text-sm">{t("orders.email")}</span>
                  <span className="text-sm">{selectedOrder.customer_email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground/50 text-sm">{t("orders.total")}</span>
                  <span className="text-lg font-bold text-gradient">{formatPrice(selectedOrder.total)}</span>
                </div>
              </div>

              {selectedOrder.customer_address && (
                <div className="glass rounded-xl p-4">
                  <p className="text-xs text-foreground/50 mb-1">{t("orders.shipping_address")}</p>
                  <p className="text-sm">{selectedOrder.customer_address}</p>
                </div>
              )}

              <div>
                <p className="text-xs text-foreground/50 mb-2">{t("orders.items")}</p>
                <div className="space-y-2">
                  {selectedOrder.items?.map((item: any, i: number) => (
                    <div key={i} className="flex items-center justify-between glass rounded-xl p-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm">{item.product_name}</span>
                        <span className="text-xs text-foreground/60">x{item.quantity}</span>
                      </div>
                      <span className="text-sm font-medium">{formatPrice(item.total)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {(() => {
                const margin = orderMargin(selectedOrder);
                return (
                  <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-4">
                    <div className="flex items-center justify-between mb-3">
                      <p className="text-sm font-semibold">Marge sur cette vente</p>
                      {selectedOrder.payment_mode === "test" && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300/90 border border-amber-500/20">
                          Commande de test
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5 text-sm">
                      {margin.lines.map((line, i) => (
                        <div key={i} className="flex justify-between gap-4">
                          <span className={line.kind === "estimated" ? "text-foreground/40" : "text-foreground/60"}>
                            {line.label}
                            {line.kind === "estimated" && " — non vérifié"}
                          </span>
                          <span className={cn(
                            "tabular-nums",
                            line.kind === "in" ? "text-foreground" : line.kind === "out" ? "text-foreground/70" : "text-foreground/40",
                          )}>
                            {line.kind === "out" ? "− " : ""}{formatPrice(line.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between items-center gap-4 border-t border-purple-500/15 mt-3 pt-3">
                      <span className="text-sm font-medium">Gain net</span>
                      {margin.net != null ? (
                        <span className="text-lg font-bold text-green-400 tabular-nums">{formatPrice(margin.net)}</span>
                      ) : (
                        <span className="text-xs text-amber-300/90 text-right">
                          Non calculable — {margin.missing.join(", ")} manquant{margin.missing.length > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {(margin.estimated.length > 0 || margin.missing.length > 0) && (
                      <p className="text-[11px] text-foreground/40 mt-2 leading-relaxed">
                        {margin.missing.length > 0 && "Renseignez le coût d'achat pour connaître le gain exact. "}
                        {margin.estimated.length > 0 && "Le coût réel d'expédition n'est pas encore suivi : il n'est pas déduit."}
                      </p>
                    )}
                  </div>
                );
              })()}

              <div>
                <p className="text-xs text-foreground/50 mb-2">{t("orders.update_status")}</p>
                {statusError && <p role="alert" className="mb-2 text-sm text-red-300">{statusError}</p>}
                <p className="mb-2 text-xs text-foreground/50">
                  Paiement : {paymentStatusLabel[selectedOrder.payment_status] || "statut inconnu"}. Ce menu ne modifie que le suivi logistique ; il ne déclenche ni paiement ni remboursement.
                </p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(statusConfig).map(([k, v]) => {
                    const Icon = v.icon;
                    const isActive = selectedOrder.status === k;
                    return (
                      <button
                        key={k}
                        disabled={saving}
                        onClick={() => updateStatus(selectedOrder.id, k as "pending" | "confirmed" | "shipped" | "delivered" | "cancelled")}
                        className={cn(
                          "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed",
                          isActive ? v.color : "glass text-foreground/60 hover:text-foreground"
                        )}
                      >
                        <Icon className="w-3 h-3" />
                        {v.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

