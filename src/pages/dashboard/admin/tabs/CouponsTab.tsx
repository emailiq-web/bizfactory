import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Plus, Trash2 } from "lucide-react";
import { Badge } from "../../../../components/ui/badge";
import { Button } from "../../../../components/ui/button";
import { GlassCard } from "../../../../components/GlassCard";
import { supabase } from "../../../../lib/supabase";
import type { PlanId } from "../../../../lib/types";

export default function CouponsTab() {
  const { coupons, redemptions, showNewCoupon, newCoupon, setShowNewCoupon, setNewCoupon, setCoupons, t } = useAdmin();
  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-grotesk text-lg font-semibold text-foreground">{t("coupon.admin_title")}</h3>
        <Button size="sm" onClick={() => setShowNewCoupon(!showNewCoupon)} className="gap-2">
          <Plus className="w-4 h-4" /> {t("coupon.admin_create")}
        </Button>
      </div>
      {showNewCoupon && (
        <GlassCard className="p-5">
          <h4 className="font-grotesk font-semibold text-foreground mb-4">{t("coupon.admin_new")}</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_code")}</label>
              <input value={newCoupon.code} onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })} placeholder={t("coupon.admin_code_placeholder")} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_type")}</label>
              <select value={newCoupon.type} onChange={(e) => setNewCoupon({ ...newCoupon, type: e.target.value as any })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50">
                <option value="percentage">{t("coupon.admin_type_percentage")}</option>
                <option value="fixed">{t("coupon.admin_type_fixed")}</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_value")}</label>
              <input type="number" value={newCoupon.value || ""} onChange={(e) => setNewCoupon({ ...newCoupon, value: Number(e.target.value) })} placeholder={t("coupon.admin_value_placeholder")} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_max_uses")}</label>
              <input type="number" value={newCoupon.max_uses || ""} onChange={(e) => setNewCoupon({ ...newCoupon, max_uses: Number(e.target.value) })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_min_amount")}</label>
              <input type="number" value={newCoupon.min_amount || ""} onChange={(e) => setNewCoupon({ ...newCoupon, min_amount: Number(e.target.value) })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50" />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_expires")}</label>
              <input type="date" value={newCoupon.expires_at} onChange={(e) => setNewCoupon({ ...newCoupon, expires_at: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50" />
            </div>
          </div>
          <div className="mb-4">
            <label className="text-xs text-foreground/50 mb-1 block">{t("coupon.admin_plans")}</label>
            <div className="flex gap-2">
              {(["free", "starter", "pro", "enterprise"] as PlanId[]).map((pid) => (
                <label key={pid} className="flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={newCoupon.plan_ids.includes(pid)} onChange={() => setNewCoupon({ ...newCoupon, plan_ids: newCoupon.plan_ids.includes(pid) ? newCoupon.plan_ids.filter((p) => p !== pid) : [...newCoupon.plan_ids, pid] })} className="rounded border-foreground/20 bg-foreground/5 text-purple-500" />
                  <span className="text-xs text-foreground/70 capitalize">{pid}</span>
                </label>
              ))}
            </div>
          </div>
<Button onClick={async () => {
            if (!newCoupon.code || !newCoupon.expires_at || newCoupon.plan_ids.length === 0) return;
            const { error } = await supabase.from("coupons").insert({
              code: newCoupon.code, type: newCoupon.type, value: newCoupon.value,
              max_uses: newCoupon.max_uses, min_amount: newCoupon.min_amount || undefined,
              expires_at: newCoupon.expires_at, active: true, plan_ids: newCoupon.plan_ids as PlanId[],
            });
            if (error) throw error;
            const { data: allCoupons } = await supabase.from("coupons").select("*");
            setCoupons(allCoupons ?? []);
            setShowNewCoupon(false);
            setNewCoupon({ code: "", type: "percentage", value: 0, max_uses: 100, expires_at: "", min_amount: 0, plan_ids: [] });
          }}>
            {t("coupon.admin_save")}
          </Button>
        </GlassCard>
      )}
      <GlassCard className="p-5">
        {coupons.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-8">{t("coupon.admin_no_coupons")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-foreground/60 border-b border-foreground/5">
                  <th className="pb-3 pr-4">{t("coupon.admin_code")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_type")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_value")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_uses")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_expires")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_status")}</th>
                  <th className="pb-3">{t("coupon.admin_actions")}</th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id} className="border-b border-foreground/5 text-foreground/70">
                    <td className="py-3 pr-4 font-mono text-purple-300">{c.code}</td>
                    <td className="py-3 pr-4">{c.type === "percentage" ? "%" : "€"}</td>
                    <td className="py-3 pr-4">{c.type === "percentage" ? `${c.value}%` : `${c.value}€`}</td>
                    <td className="py-3 pr-4">{c.used_count}/{c.max_uses}</td>
                    <td className="py-3 pr-4 text-xs">{new Date(c.expires_at).toLocaleDateString()}</td>
                    <td className="py-3 pr-4">
                      <Badge className={c.active ? "bg-green-500/10 text-green-400" : "bg-red-500/10 text-red-400"}>
                        {c.active ? t("coupon.admin_active") : t("coupon.admin_inactive")}
                      </Badge>
                    </td>
                    <td className="py-3">
                      <button onClick={async () => { await supabase.from("coupons").update({ active: !c.active }).eq("id", c.id); const { data: allCoupons } = await supabase.from("coupons").select("*");
                          setCoupons(allCoupons ?? []); }} className="text-xs text-foreground/60 hover:text-foreground mr-3">
                        {c.active ? t("coupon.admin_inactive") : t("coupon.admin_active")}
                      </button>
                      <button onClick={async () => { await supabase.from("coupons").delete().eq("id", c.id); const { data: allCoupons } = await supabase.from("coupons").select("*");
                          setCoupons(allCoupons ?? []); }} className="text-xs text-red-400 hover:text-red-300">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
      <GlassCard className="p-5">
        <h4 className="font-grotesk font-semibold text-foreground mb-4">{t("coupon.admin_redemption_history")}</h4>
        {redemptions.length === 0 ? (
          <p className="text-foreground/60 text-sm text-center py-4">{t("coupon.admin_no_redemptions")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-foreground/60 border-b border-foreground/5">
                  <th className="pb-3 pr-4">{t("coupon.admin_code")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_email")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_plan")}</th>
                  <th className="pb-3 pr-4">{t("coupon.admin_discount")}</th>
                  <th className="pb-3">{t("coupon.admin_date")}</th>
                </tr>
              </thead>
              <tbody>
                {redemptions.map((r, i) => (
                  <tr key={i} className="border-b border-foreground/5 text-foreground/70">
                    <td className="py-3 pr-4 font-mono text-purple-300">{r.code}</td>
                    <td className="py-3 pr-4">{r.email}</td>
                    <td className="py-3 pr-4">{r.plan}</td>
                    <td className="py-3 pr-4">{r.discount}€</td>
                    <td className="py-3 text-xs">{new Date(r.date).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


