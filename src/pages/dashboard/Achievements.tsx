import { useState, useEffect } from "react";
import { m } from "framer-motion";
import { Trophy, Target, Gift, Check, Lock, Sparkles, Medal } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { cn } from "../../lib/utils";
import type { Badge as BadgeType, Challenge } from "../../lib/types";

export default function Achievements() {
  const [badges, setBadges] = useState<BadgeType[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [claiming, setClaiming] = useState<string | null>(null);

  useEffect(() => {
    setBadges([]);
    setChallenges([]);
  }, []);

  const handleClaim = async (key: string) => {
    setClaiming(key);
    setChallenges([]);
    setClaiming(null);
  };

  const earnedBadges = badges.filter((b) => b.unlocked_at);
  const lockedBadges = badges.filter((b) => !b.unlocked_at);

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Trophy className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="font-grotesk text-2xl font-bold text-foreground">Succès & Défis</h1>
          <p className="text-foreground/50 text-sm mt-1">{earnedBadges.length}/{badges.length} badges débloqués</p>
        </div>
      </div>

      {/* Weekly Challenges */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Target className="w-5 h-5 text-amber-400" />
          <h2 className="font-grotesk text-lg font-semibold text-foreground">Défis Hebdomadaires</h2>
          {challenges.filter((c) => c.completed && !c.reward_claimed).length > 0 && (
            <Badge className="bg-green-500/10 text-green-400 border-green-500/30">
              Récompenses disponibles !
            </Badge>
          )}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {challenges.map((ch) => {
            const progressPct = Math.min((ch.progress / ch.target) * 100, 100);
            return (
              <GlassCard key={ch.id} className={cn("p-5 transition-all", ch.completed && "border-emerald-500/30")}>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-grotesk font-semibold text-foreground text-sm">{ch.name}</h3>
                  {ch.completed ? (
                    <Badge className="bg-green-500/10 text-green-400 border-green-500/30">Terminé</Badge>
                  ) : (
                    <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">En cours</Badge>
                  )}
                </div>
                <p className="text-xs text-foreground/50 mb-3">{ch.description}</p>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-foreground/60">Progression</span>
                  <span className="text-xs font-medium text-foreground">{Math.min(ch.progress, ch.target)}/{ch.target}</span>
                </div>
                <div className="h-2 rounded-full bg-foreground/5 overflow-hidden mb-3">
                  <div className={cn("h-full rounded-full transition-all duration-500", ch.completed ? "bg-emerald-500" : "bg-purple-500")} style={{ width: `${progressPct}%` }} />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-xs text-foreground/60">
                    <Gift className="w-3 h-3" />
                    <span>{ch.reward_type === "credits" ? `${ch.reward_value} crédits IA` : "Badge spécial"}</span>
                  </div>
                  {ch.completed && !ch.reward_claimed && (
                    <Button size="sm" onClick={() => handleClaim(ch.key)} disabled={claiming === ch.key} className="text-xs">
                      {claiming === ch.key ? "..." : "Réclamer"}
                    </Button>
                  )}
                  {ch.reward_claimed && (
                    <Check className="w-4 h-4 text-emerald-400" />
                  )}
                </div>
              </GlassCard>
            );
          })}
        </div>
      </div>

      {/* Badges */}
      <div className="mb-6">
        <div className="flex items-center gap-2 mb-4">
          <Medal className="w-5 h-5 text-purple-400" />
          <h2 className="font-grotesk text-lg font-semibold text-foreground">Badges ({earnedBadges.length}/{badges.length})</h2>
        </div>
      </div>

      {/* Earned Badges */}
      {earnedBadges.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm text-emerald-400 font-medium mb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4" /> Débloqués
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {earnedBadges.map((badge) => (
              <m.div
                key={badge.id}
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="glass rounded-xl p-4 text-center border-emerald-500/20"
              >
                <div className="text-3xl mb-2">{badge.icon}</div>
                <h4 className="text-sm font-semibold text-foreground">{badge.name}</h4>
                <p className="text-xs text-foreground/60 mt-1">{badge.description}</p>
                {badge.unlocked_at && (
                  <p className="text-[10px] text-emerald-400/60 mt-2">
                    {new Date(badge.unlocked_at).toLocaleDateString()}
                  </p>
                )}
              </m.div>
            ))}
          </div>
        </div>
      )}

      {/* Locked Badges */}
      <div>
        <h3 className="text-sm text-foreground/60 font-medium mb-3 flex items-center gap-2">
          <Lock className="w-4 h-4" /> À débloquer
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {lockedBadges.map((badge) => {
            const pct = badge.target ? Math.min(((badge.progress || 0) / badge.target) * 100, 100) : 0;
            return (
              <GlassCard key={badge.id} className="p-4 text-center opacity-60 hover:opacity-80 transition-opacity">
                <div className="text-3xl mb-2 grayscale">{badge.icon}</div>
                <h4 className="text-sm font-semibold text-foreground">{badge.name}</h4>
                <p className="text-xs text-foreground/60 mt-1">{badge.description}</p>
                {badge.target && badge.target > 1 && (
                  <div className="mt-3">
                    <div className="h-1.5 rounded-full bg-foreground/5 overflow-hidden">
                      <div className="h-full rounded-full bg-purple-500/50" style={{ width: `${pct}%` }} />
                    </div>
                    <p className="text-[10px] text-foreground/50 mt-1">{badge.progress || 0}/{badge.target}</p>
                  </div>
                )}
              </GlassCard>
            );
          })}
        </div>
      </div>
    </div>
  );
}

