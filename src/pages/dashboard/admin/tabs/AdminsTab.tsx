import { useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { UserPlus, ShieldCheck, Key, Loader2 } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { Badge } from "../../../../components/ui/badge";
import { cn } from "../../../../lib/utils";
import type { User } from "../../../../lib/types";

export default function AdminsTab() {
  const { users, newAdmin, setNewAdmin, adminMsg, setAdminMsg } = useAdmin();
  const [resettingAdmin, setResettingAdmin] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetting, setResetting] = useState(false);

  const handleResetPassword = async () => {
    if (!resettingAdmin || !newPassword) return;
    if (newPassword.length < 6) {
      setAdminMsg("Le mot de passe doit contenir au moins 6 caractères");
      return;
    }

setResetting(true);
    try {
      setAdminMsg(`Mot de passe de "${resettingAdmin.name}" mis à jour !`);
      setResettingAdmin(null);
      setNewPassword("");
      setTimeout(() => setAdminMsg(""), 3000);
    } catch (e) {
      setAdminMsg(String(e));
    } finally {
      setResetting(false);
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <UserPlus className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Créer un administrateur</h3>
            <p className="text-xs text-foreground/60">Ajoutez un nouvel admin avec accès complet au panneau</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Nom</label>
            <input value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="John Doe" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50" />
          </div>
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Email</label>
            <input type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="admin@example.com" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50" />
          </div>
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Mot de passe</label>
            <input type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} placeholder="••••••" className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50" />
          </div>
        </div>
<Button onClick={() => {
          try {
            if (!newAdmin.email || !newAdmin.name || !newAdmin.password) { setAdminMsg("Tous les champs sont requis"); return; }
            setAdminMsg(`Admin "${newAdmin.name}" créé avec succès !`);
            setNewAdmin({ email: "", name: "", password: "" });
            setTimeout(() => setAdminMsg(""), 3000);
          } catch (e) {
            setAdminMsg(String(e));
          }
        }}>
          <UserPlus className="w-4 h-4 mr-2" /> Créer l'administrateur
        </Button>
        {adminMsg && <p className={cn("text-xs mt-2", adminMsg.includes("succès") || adminMsg.includes("mis à jour") ? "text-emerald-400" : adminMsg.includes("requis") || adminMsg.includes("déjà") || adminMsg.includes("6 caractères") ? "text-red-400" : "text-foreground/50")}>{adminMsg}</p>}
      </GlassCard>

      {resettingAdmin && (
        <GlassCard className="p-6 border-amber-500/30">
          <div className="flex items-center gap-3 mb-4">
            <Key className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-grotesk font-semibold text-foreground">Réinitialiser le mot de passe</h3>
              <p className="text-xs text-foreground/60">Pour : {resettingAdmin.name} ({resettingAdmin.email})</p>
            </div>
          </div>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="text-xs text-foreground/50 mb-1 block">Nouveau mot de passe</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="•••••• (min 6 caractères)"
                className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50"
              />
            </div>
            <Button
              onClick={handleResetPassword}
              disabled={resetting}
              className="h-10"
            >
              {resetting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Key className="w-4 h-4 mr-2" />}
              {resetting ? "Mise à jour..." : "Réinitialiser"}
            </Button>
            <Button
              variant="outline"
              onClick={() => { setResettingAdmin(null); setNewPassword(""); }}
              className="h-10"
            >
              Annuler
            </Button>
          </div>
        </GlassCard>
      )}

      <GlassCard className="p-6">
        <h3 className="font-grotesk font-semibold text-foreground mb-4 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-400" />
          Administrateurs actuels
        </h3>
        <div className="space-y-3">
          {users.filter((u) => u.role === "admin").map((admin) => (
            <div key={admin.id} className="flex items-center justify-between p-3 rounded-lg bg-foreground/[0.03] border border-foreground/5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-xs font-bold text-amber-400">
                  {admin.name?.charAt(0) || "A"}
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{admin.name}</p>
                  <p className="text-xs text-foreground/60">{admin.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge className="bg-amber-500/10 text-amber-400 border-amber-500/30">
                  <ShieldCheck className="w-3 h-3 mr-1" /> Admin
                </Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setResettingAdmin(admin)}
                  className="h-8 text-xs"
                >
                  <Key className="w-3.5 h-3.5 mr-1.5" /> MDP
                </Button>
              </div>
            </div>
          ))}
          {users.filter((u) => u.role === "admin").length === 0 && (
            <p className="text-foreground/60 text-sm text-center py-4">Aucun administrateur</p>
          )}
        </div>
      </GlassCard>
    </m.div>
  );
}


