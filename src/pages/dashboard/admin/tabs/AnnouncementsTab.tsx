import { useState, useEffect } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Mail, Megaphone, Clock, Send, Trash2, Edit2 } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Badge } from "../../../../components/ui/badge";

export default function AnnouncementsTab() {
  useAdmin();
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newTarget, setNewTarget] = useState("all");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const ann: any[] = [];
    setAnnouncements(ann);
  }, []);

  const sendAnnouncement = async () => {
    if (!newTitle || !newBody) return;
    setSending(true);
    try {
      const ann = { id: Date.now().toString(), title: newTitle, body: newBody, target: newTarget, created_at: new Date().toISOString(), active: true };
      setAnnouncements([ann, ...announcements]);
      setNewTitle(""); setNewBody("");
    } catch {
      // L'annonce est déjà ajoutée à l'état local ; rien à restaurer ici.
    }
    finally { setSending(false); }
  };

  const toggleAnnouncement = (id: string) => {
    setAnnouncements(announcements.map(a => a.id === id ? { ...a, active: !a.active } : a));
  };

  const deleteAnnouncement = (id: string) => {
    setAnnouncements(announcements.filter(a => a.id !== id));
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="flex items-center gap-3 mb-4">
        <Megaphone className="w-5 h-5 text-purple-400" />
        <h2 className="font-grotesk font-semibold text-lg">Annonces et notifications</h2>
      </div>

      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <Mail className="w-5 h-5 text-purple-400" />
          <h3 className="font-medium text-foreground">Créer une nouvelle annonce</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="flex-1">
            <label className="block text-xs text-foreground/50 mb-1 uppercase tracking-wider">Titre</label>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Nouvelle fonctionnalité disponible"
              className="w-full px-3 py-2 rounded-lg bg-foreground/5 border border-foreground/10 focus:border-purple-500 text-sm"
            />
          </div>
          <div className="flex-1">
            <label className="block text-xs text-foreground/50 mb-1 uppercase tracking-wider">Destinataires</label>
            <select
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-foreground/5 border border-foreground/10 focus:border-purple-500 text-sm"
            >
              <option value="all">Tous les utilisateurs</option>
              <option value="premium">Abonnés Premium</option>
              <option value="free">Utilisateurs gratuits</option>
              <option value="admins">Administrateurs</option>
            </select>
          </div>
        </div>
        <div className="mb-4">
          <label className="block text-xs text-foreground/50 mb-1 uppercase tracking-wider">Message</label>
          <textarea
            value={newBody}
            onChange={(e) => setNewBody(e.target.value)}
            rows={3}
            placeholder="Décrivez l'annonce..."
            className="w-full px-3 py-2 rounded-lg bg-foreground/5 border border-foreground/10 focus:border-purple-500 text-sm"
          />
        </div>
        <button
          onClick={sendAnnouncement}
          disabled={sending || !newTitle || !newBody}
          className="w-full py-3 rounded-lg bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 disabled:opacity-50 text-sm font-medium text-white transition-all flex items-center justify-center gap-2"
        >
          <Send className="w-4 h-4" /> Envoyer
        </button>
      </GlassCard>

      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-purple-400" />
            <h3 className="font-medium text-foreground">Annonces actives</h3>
          </div>
          <Badge className={announcements.length > 0 ? "bg-purple-500/10 text-purple-400 border-purple-500/20 text-[10px]" : "bg-foreground/10 text-foreground/50 border-foreground/20 text-[10px]"}>
            {announcements.length}
          </Badge>
        </div>
        <div className="space-y-3">
          {announcements.length > 0 ? announcements.map((ann) => (
            <div key={ann.id} className="p-4 rounded-lg bg-foreground/5 border border-foreground/10">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{ann.title}</span>
                  <Badge className={ann.active ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20 text-[10px]" : "bg-red-500/10 text-red-400 border-red-500/20 text-[10px]"}>
                    {ann.active ? "Actif" : "Inactif"}
                  </Badge>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => toggleAnnouncement(ann.id)} className="p-1 hover:bg-foreground/10 rounded">
                    <Edit2 className="w-3 h-3 text-foreground/50" />
                  </button>
                  <button onClick={() => deleteAnnouncement(ann.id)} className="p-1 hover:bg-red-500/10 rounded">
                    <Trash2 className="w-3 h-3 text-foreground/50" />
                  </button>
                </div>
              </div>
              <p className="text-sm text-foreground/60 mb-2">{ann.body}</p>
              <div className="flex justify-between text-[10px] text-foreground/40">
                <span>{ann.target}</span>
                <span>{new Date(ann.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          )) : (
            <div className="text-center py-8 text-foreground/50 text-sm">Aucune annonce pour le moment</div>
          )}
        </div>
      </GlassCard>
    </m.div>
  );
}
