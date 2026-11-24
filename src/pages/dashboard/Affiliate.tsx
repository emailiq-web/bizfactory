import { useState, useEffect } from "react";
import {
  Share2, Copy, Check, Users, TrendingUp, Gift, ExternalLink,
  DollarSign, Clock, UserCheck
} from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { useTranslation } from "../../lib/i18n";
import { getSiteUrl } from "../../lib/authConfig";
import type { Referral } from "../../lib/types";

export default function Affiliate() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [referrals, setReferrals] = useState<Referral[]>([]);
  const [stats, setStats] = useState({ total: 0, converted: 0, pending: 0, earnings: 0 });
  const [copied, setCopied] = useState(false);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    supabase.from("referrals").select("*").then(({ data: r, error }) => {
      if (!error) setReferrals(r || []);
    });
    supabase.from("referrals").select("*").then(({ data: r, error }) => {
      if (!error) {
        const rs = r || [];
        setStats({ total: rs.length, converted: rs.filter((x: any) => x.status === "converted").length, pending: rs.filter((x: any) => x.status === "pending").length, earnings: rs.filter((x: any) => x.status === "converted").reduce((s: number, x: any) => s + (x.reward_amount || 0), 0) });
      }
    });
    setEnabled(true);
  }, []);

  const referralCode = user?.referral_code || "";
  const referralLink = `${getSiteUrl()}/register?ref=${encodeURIComponent(referralCode)}`;

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Presse-papiers indisponible (permissions navigateur) : rien à signaler.
    }
  };

  const statusBadge = (status: string) => {
    const variants: Record<string, string> = {
      pending: "bg-amber-500/10 text-amber-400 border-amber-500/30",
      converted: "bg-green-500/10 text-green-400 border-green-500/30",
      expired: "bg-red-500/10 text-red-400 border-red-500/30",
    };
    return variants[status] || variants.pending;
  };

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Share2 className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">{t("affiliate.title")}</h1>
          <p className="text-foreground/50 text-sm">{t("affiliate.subtitle")}</p>
        </div>
      </div>

      {!enabled ? (
        <GlassCard className="p-10 text-center">
          <Gift className="w-12 h-12 mx-auto mb-4 text-foreground/50" />
          <h3 className="text-lg font-semibold text-foreground mb-2">{t("affiliate.upgrade_needed")}</h3>
          <p className="text-foreground/50 text-sm mb-4">{t("affiliate.reward_per_ref")}</p>
          <Button onClick={() => window.location.href = "/pricing"}>
            {t("trial.upgrade")}
          </Button>
        </GlassCard>
      ) : (
        <>
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <GlassCard className="p-5">
              <div className="flex items-center gap-3 mb-2">
                <Users className="w-5 h-5 text-purple-400" />
                <span className="text-sm text-foreground/50">{t("affiliate.total_refs")}</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.total}</p>
            </GlassCard>
            <GlassCard className="p-5">
              <div className="flex items-center gap-3 mb-2">
                <UserCheck className="w-5 h-5 text-green-400" />
                <span className="text-sm text-foreground/50">{t("affiliate.converted")}</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.converted}</p>
            </GlassCard>
            <GlassCard className="p-5">
              <div className="flex items-center gap-3 mb-2">
                <Clock className="w-5 h-5 text-amber-400" />
                <span className="text-sm text-foreground/50">{t("affiliate.pending")}</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.pending}</p>
            </GlassCard>
            <GlassCard className="p-5">
              <div className="flex items-center gap-3 mb-2">
                <DollarSign className="w-5 h-5 text-emerald-400" />
                <span className="text-sm text-foreground/50">{t("affiliate.earnings")}</span>
              </div>
              <p className="text-2xl font-bold text-foreground">{stats.earnings}€</p>
            </GlassCard>
          </div>

          {/* Share section */}
          <GlassCard className="p-6 mb-6">
            <h3 className="font-grotesk text-lg font-semibold text-foreground mb-1">{t("affiliate.share_title")}</h3>
            <p className="text-sm text-foreground/50 mb-4">{t("affiliate.share_desc")}</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-foreground/50 mb-1 block">{t("affiliate.your_code")}</label>
                <div className="flex gap-2">
                  <div className="flex-1 glass rounded-lg px-4 py-3 font-mono text-lg text-purple-300 border border-purple-500/20">
                    {referralCode}
                  </div>
                  <Button variant="outline" onClick={() => copyToClipboard(referralCode)} className="gap-2">
                    {copied ? <><Check className="w-4 h-4 text-green-400" /> {t("affiliate.copied")}</> : <><Copy className="w-4 h-4" /> {t("affiliate.copy")}</>}
                  </Button>
                </div>
              </div>
              <div>
                <label className="text-xs text-foreground/50 mb-1 block">{t("affiliate.your_link")}</label>
                <div className="flex gap-2">
                  <div className="flex-1 glass rounded-lg px-4 py-3 text-sm text-foreground/70 border border-foreground/10 truncate">
                    {referralLink}
                  </div>
                  <Button variant="outline" onClick={() => copyToClipboard(referralLink)} className="gap-2">
                    {copied ? <><Check className="w-4 h-4 text-green-400" /> {t("affiliate.copied")}</> : <><Copy className="w-4 h-4" /> {t("affiliate.copy")}</>}
                  </Button>
                  <Button onClick={() => window.open(referralLink, "_blank")} className="gap-2">
                    <ExternalLink className="w-4 h-4" /> {t("common.new")}
                  </Button>
                </div>
              </div>
            </div>
            <p className="mt-4 text-sm text-emerald-400 flex items-center gap-2">
              <Gift className="w-4 h-4" /> {t("affiliate.reward_per_ref")}
            </p>
          </GlassCard>

          {/* Referrals list */}
          <GlassCard className="p-6">
            <h3 className="font-grotesk text-lg font-semibold text-foreground mb-4">
              <TrendingUp className="w-5 h-5 inline mr-2 text-purple-400" />
              {t("affiliate.title")}
            </h3>
            {referrals.length === 0 ? (
              <p className="text-foreground/60 text-sm text-center py-8">{t("affiliate.no_refs")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-foreground/60 border-b border-foreground/5">
                      <th className="pb-3 pr-4">{t("affiliate.ref_email")}</th>
                      <th className="pb-3 pr-4">{t("affiliate.ref_name")}</th>
                      <th className="pb-3 pr-4">{t("affiliate.ref_status")}</th>
                      <th className="pb-3 pr-4">{t("affiliate.ref_date")}</th>
                      <th className="pb-3">{t("affiliate.ref_reward")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {referrals.map((ref) => (
                      <tr key={ref.id} className="border-b border-foreground/5 text-foreground/70">
                        <td className="py-3 pr-4">{ref.referred_email}</td>
                        <td className="py-3 pr-4">{ref.referred_name || "—"}</td>
                        <td className="py-3 pr-4">
                          <Badge className={statusBadge(ref.status)}>
                            {t(`affiliate.status_${ref.status}`)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4 text-xs">{new Date(ref.created_at).toLocaleDateString()}</td>
                        <td className="py-3">{ref.reward_credited ? `${ref.reward_amount}€` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </GlassCard>
        </>
      )}
    </div>
  );
}

