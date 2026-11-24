import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Trophy, Medal, Store, DollarSign, Award, TrendingUp, Crown } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Badge } from "../../components/ui/badge";
import { cn, formatPrice } from "../../lib/utils";

const rankColors = ["text-yellow-400", "text-purple-400", "text-amber-400"];
const rankBg = ["bg-yellow-500/10 border-yellow-500/20", "bg-purple-500/10 border-purple-500/20", "bg-amber-500/10 border-amber-500/20"];

export default function Leaderboard() {
  const [leaders, setLeaders] = useState<{ name: string; email: string; stores: number; revenue: number; badges: number; score: number }[]>([]);

  useEffect(() => {
    setLeaders([]);
  }, []);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Trophy className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Classement</h1>
          <p className="text-foreground/50 text-sm mt-1">Les boutiques les plus performantes</p>
        </div>
      </div>

      {/* Podium */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {leaders.slice(0, 3).map((l, i) => (
          <m.div
            key={l.email}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={cn(
              "glass rounded-2xl p-6 text-center border",
              rankBg[i],
              i === 0 && "scale-105"
            )}
          >
            <div className="flex justify-center mb-3">
              {i === 0 ? <Crown className="w-8 h-8 text-yellow-400" /> :
               i === 1 ? <Medal className="w-8 h-8 text-purple-400" /> :
               <Medal className="w-8 h-8 text-amber-400" />}
            </div>
            <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-purple-500/20 border border-purple-500/30 flex items-center justify-center text-xl font-bold text-purple-300">
              {l.name.charAt(0).toUpperCase()}
            </div>
            <h3 className="font-grotesk font-semibold text-foreground">{l.name}</h3>
            <div className="flex items-center justify-center gap-2 mt-2 text-xs text-foreground/60">
              <Store className="w-3 h-3" /> {l.stores}
              <DollarSign className="w-3 h-3" /> {formatPrice(l.revenue)}
              <Award className="w-3 h-3" /> {l.badges}
            </div>
            <div className="mt-3 text-2xl font-bold text-purple-400">{l.score.toLocaleString()}</div>
            <p className="text-[10px] text-foreground/50">points</p>
          </m.div>
        ))}
      </div>

      {/* Full Ranking */}
      <GlassCard className="overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-foreground/5 text-foreground/60 text-xs uppercase tracking-wider">
                <th className="text-left p-4 font-medium w-12">#</th>
                <th className="text-left p-4 font-medium">Utilisateur</th>
                <th className="text-center p-4 font-medium"><Store className="w-3.5 h-3.5 inline" /> Boutiques</th>
                <th className="text-center p-4 font-medium"><DollarSign className="w-3.5 h-3.5 inline" /> Revenu</th>
                <th className="text-center p-4 font-medium"><Award className="w-3.5 h-3.5 inline" /> Badges</th>
                <th className="text-center p-4 font-medium"><TrendingUp className="w-3.5 h-3.5 inline" /> Score</th>
              </tr>
            </thead>
            <tbody>
              {leaders.map((l, i) => (
                <m.tr
                  key={l.email}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: i * 0.03 }}
                  className={cn(
                    "border-b border-foreground/5 last:border-0 hover:bg-foreground/[0.02] transition-colors",
                    i < 3 && "bg-purple-500/[0.03]"
                  )}
                >
                  <td className="p-4">
                    <span className={cn("font-bold text-lg", i < 3 ? rankColors[i] : "text-foreground/50")}>
                      #{i + 1}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-xs font-bold text-purple-300">
                        {l.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-sm text-foreground">{l.name}</p>
                        <p className="text-xs text-foreground/60">{l.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 text-center text-foreground/70">{l.stores}</td>
                  <td className="p-4 text-center font-medium text-foreground">{formatPrice(l.revenue)}</td>
                  <td className="p-4 text-center">
                    <Badge className="bg-purple-500/10 text-purple-400 border-purple-500/30">{l.badges}</Badge>
                  </td>
                  <td className="p-4 text-center">
                    <span className="font-bold text-lg text-purple-400">{l.score.toLocaleString()}</span>
                  </td>
                </m.tr>
              ))}
            </tbody>
          </table>
        </div>
        {leaders.length === 0 && (
          <div className="text-center py-12 text-foreground/50">
            <TrendingUp className="w-8 h-8 mx-auto mb-2" />
            <p className="text-sm">Aucun classement disponible</p>
          </div>
        )}
      </GlassCard>
    </div>
  );
}

