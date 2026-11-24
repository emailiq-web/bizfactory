import { useState } from "react";
import { m } from "framer-motion";
import { Mail, UserPlus, X, Crown } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { useTranslation } from "../../lib/i18n";
import { useTeamMembers, useAddTeamMember, useRemoveTeamMember, useCurrentUser } from "../../lib/queries";
import { cn } from "../../lib/utils";

export default function TeamPage() {
  const { t } = useTranslation();
  const { data: user } = useCurrentUser();
  const { data: team = [] } = useTeamMembers();
  const addMember = useAddTeamMember();
  const removeMember = useRemoveTeamMember();
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteSent, setInviteSent] = useState(false);
  const [inviteError, setInviteError] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState("");

  const handleInvite = async () => {
    if (!inviteEmail) return;
    setInviteError("");
    try {
      // Seul l'enregistrement en base est réel : aucun e-mail n'est envoyé.
      await addMember.mutateAsync({
        email: inviteEmail,
        name: inviteEmail.split("@")[0],
        role: "member",
        joined_at: new Date().toISOString().split("T")[0],
      });
      setInviteSent(true);
      setTimeout(() => {
        setInviteOpen(false);
        setInviteSent(false);
        setInviteEmail("");
      }, 1500);
    } catch {
      setInviteError("Ajout impossible. Le membre n'a pas été enregistré, réessayez.");
    }
  };

  const handleRemove = async (id: string) => {
    setRemoveError("");
    try {
      await removeMember.mutateAsync(id);
      setRemoving(null);
    } catch {
      setRemoveError("Retrait impossible. Le membre est toujours dans l'équipe, réessayez.");
    }
  };

  const isAdmin = user?.role === "admin";

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-grotesk text-3xl font-bold">{t("team.title")}</h1>
          <p className="text-foreground/50 mt-1">{team.length} membre{team.length > 1 ? "s" : ""}</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setInviteOpen(true)} className="gap-2">
            <UserPlus className="w-4 h-4" /> {t("team.invite")}
          </Button>
        )}
      </div>

      <div className="grid gap-4">
        {team.map((member) => (
          <m.div
            key={member.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <GlassCard className="p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0",
                    member.role === "admin"
                      ? "gradient-primary"
                      : "bg-foreground/10"
                  )}>
                    {member.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{member.name}</p>
                      {member.role === "admin" && (
                        <Crown className="w-3.5 h-3.5 text-amber-400" />
                      )}
                    </div>
                    <p className="text-sm text-foreground/50">{member.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "text-xs px-2.5 py-1 rounded-full border",
                    member.role === "admin"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-400"
                      : "border-purple-500/30 bg-purple-500/10 text-purple-400"
                  )}>
                    {member.role === "admin" ? t("team.role.admin") : t("team.role.member")}
                    {member.email === user?.email ? ` (${t("team.you")})` : ""}
                  </span>
                  {isAdmin && member.role !== "admin" && (
                    <button
                      onClick={() => setRemoving(member.id)}
                      className="p-2 rounded-lg hover:bg-red-500/10 text-foreground/50 hover:text-red-400 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </GlassCard>
          </m.div>
        ))}
      </div>

      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <m.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md mx-4"
          >
            <GlassCard className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="font-grotesk text-xl font-semibold">{t("team.invite_modal_title")}</h2>
                <button onClick={() => { setInviteOpen(false); setInviteSent(false); }} className="text-foreground/50 hover:text-foreground">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {inviteSent ? (
                <div className="text-center py-8">
                  <Mail className="w-12 h-12 text-green-400 mx-auto mb-3" />
                  <p className="text-green-400 font-medium">Membre ajouté à l'équipe.</p>
                  <p className="text-xs text-foreground/50 mt-2">Aucun e-mail d'invitation n'a été envoyé.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs text-foreground/50 block mb-1">{t("team.invite_email")}</label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
                      <Input
                        type="email"
                        placeholder="email@example.com"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="pl-10"
                      />
                    </div>
                  </div>
                  {inviteError && <p className="text-xs text-red-400" role="alert">{inviteError}</p>}
                  <Button onClick={handleInvite} className="w-full gap-2" disabled={!inviteEmail || addMember.isPending}>
                    <UserPlus className="w-4 h-4" /> {t("team.invite")}
                  </Button>
                  <p className="text-xs text-foreground/50">L'ajout enregistre le membre ; aucun e-mail n'est envoyé.</p>
                </div>
              )}
            </GlassCard>
          </m.div>
        </div>
      )}

      {removing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <m.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-sm mx-4"
          >
            <GlassCard className="p-6 text-center">
              <p className="mb-6">Retirer ce membre de l'équipe ?</p>
              {removeError && <p className="text-xs text-red-400 mb-4" role="alert">{removeError}</p>}
              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={() => { setRemoving(null); setRemoveError(""); }}>{t("common.cancel")}</Button>
                <Button variant="destructive" disabled={removeMember.isPending} onClick={() => handleRemove(removing)}>{t("common.delete")}</Button>
              </div>
            </GlassCard>
          </m.div>
        </div>
      )}
    </div>
  );
}

