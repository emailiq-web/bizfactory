import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { ShoppingCart, RefreshCw } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { GlassCard } from "../../../../components/GlassCard";
import { cn, formatPrice } from "../../../../lib/utils";
import { supabase } from "../../../../lib/supabase";

export default function OrdersTab() {
  const { allOrders, setAllOrders } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Toutes les commandes</h2>
          </div>
          <Button size="sm" variant="outline" className="text-xs" onClick={async () => { const { data } = await supabase.from("orders").select("*");
              setAllOrders(data ?? []); }}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Rafraîchir
          </Button>
        </div>
        {allOrders.length === 0 && <p className="text-foreground/60 text-sm text-center py-10">Aucune commande</p>}
        <div className="space-y-2 max-h-[700px] overflow-y-auto">
          {allOrders.map((o) => (
            <GlassCard key={o.id} className="p-4">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-mono text-foreground/50">{o.id}</span>
                    <Badge className={cn("text-[10px]", o.status === "delivered" ? "bg-green-500/10 text-green-400" : o.status === "confirmed" || o.status === "shipped" ? "bg-purple-500/10 text-purple-400" : o.status === "refunded" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400")}>
                      {o.status}
                    </Badge>
                    <Badge className={cn("text-[10px]", o.payment_status === "paid" ? "bg-green-500/10 text-green-400" : o.payment_status === "refunded" ? "bg-red-500/10 text-red-400" : "bg-amber-500/10 text-amber-400")}>
                      {o.payment_status}
                    </Badge>
                  </div>
                  <p className="text-sm font-medium text-foreground">{o.customer_name}</p>
                  <p className="text-xs text-foreground/60">{o.customer_email}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {o.items?.map((item: any, i: number) => (
                      <span key={i} className="text-xs bg-foreground/5 px-2 py-1 rounded">{item.product_name} ×{item.quantity}</span>
                    ))}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-foreground">{formatPrice(o.total, "EUR", "fr-FR")}</p>
                  <p className="text-xs text-foreground/50 mt-1">{new Date(o.created_at || o.date || o.id).toLocaleDateString("fr-FR")}</p>
                  {Number(o.total) > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs text-foreground/50 border-foreground/10 mt-2"
                      disabled
                      title="Le remboursement doit être effectué dans Stripe, pas depuis ce tableau de bord."
                    >
                      Rembourser (via Stripe)
                    </Button>
                  )}
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </GlassCard>
    </m.div>
  );
}


