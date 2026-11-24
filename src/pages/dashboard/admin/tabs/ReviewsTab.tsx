import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Star, RefreshCw } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { GlassCard } from "../../../../components/GlassCard";
import { cn } from "../../../../lib/utils";
import { supabase } from "../../../../lib/supabase";

export default function ReviewsTab() {
  const { reviews, refresh } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Star className="w-5 h-5 text-purple-400" />
            <h2 className="font-grotesk font-semibold">Avis clients</h2>
          </div>
          <Button size="sm" variant="outline" className="text-xs" onClick={() => refresh("reviews")}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Rafraîchir
          </Button>
        </div>
        {reviews.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-10">Aucun avis</p>
        ) : (
          <div className="space-y-2">
            {reviews.map((r) => (
              <GlassCard key={r.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-medium text-foreground">{r.product_name}</span>
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className={cn("w-3 h-3", s <= r.rating ? "text-amber-400 fill-amber-400" : "text-foreground/20")} />
                        ))}
                      </div>
                      <Badge className={cn("text-[10px]", r.status === "approved" ? "bg-green-500/10 text-green-400" : r.status === "pending" ? "bg-amber-500/10 text-amber-400" : "bg-red-500/10 text-red-400")}>
                        {r.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-foreground/70 italic">"{r.comment}"</p>
                    <p className="text-[11px] text-foreground/50 mt-1">{r.customer_name} &lt;{r.customer_email}&gt;</p>
                  </div>
                  {r.status === "pending" && (
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" className="text-xs text-green-400 border-green-500/30" onClick={() => { void supabase.from("reviews").update({ status: "approved" }).eq("id", r.id); refresh("reviews"); }}>
                        Approuver
                      </Button>
                      <Button size="sm" variant="outline" className="text-xs text-red-400 border-red-500/30" onClick={() => { void supabase.from("reviews").update({ status: "rejected" }).eq("id", r.id); refresh("reviews"); }}>
                        Rejeter
                      </Button>
                    </div>
                  )}
                </div>
              </GlassCard>
            ))}
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


