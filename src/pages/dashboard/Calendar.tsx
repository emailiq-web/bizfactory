import { useState, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Phone, Video, Check, Loader2, Clock, ExternalLink, Trash2 } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { useToast } from "../../components/Toast";
import { supabase } from "../../lib/supabase";
import { cn } from "../../lib/utils";
import type { CalendarEvent, CallBooking } from "../../lib/types";

const MONTHS = ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];
const DAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#06b6d4"];

export default function Calendrier() {
  const { toast } = useToast();
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [calls, setCalls] = useState<CallBooking[]>([]);
  const [viewDate, setViewDate] = useState(new Date());
  const [showEventModal, setShowEventModal] = useState(false);
  const [showCallModal, setShowCallModal] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({ title: "", description: "", date: "", start_time: "09:00", end_time: "10:00", color: "#6366f1" });
  const [callForm, setCallForm] = useState({ with_name: "", with_email: "", with_role: "client" as "team" | "client" | "support", title: "", description: "", date: "", start_time: "10:00", end_time: "10:30" });
  const [saving, setSaving] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const [eventsRes, callsRes] = await Promise.all([
      supabase.from("calendar_events").select("*"),
      supabase.from("call_bookings").select("*"),
    ]);
    if (eventsRes.error) toast("error", "Événements non chargés", eventsRes.error.message);
    if (callsRes.error) toast("error", "Calls non chargés", callsRes.error.message);
    setEvents(eventsRes.data || []);
    setCalls(callsRes.data || []);
    setLoading(false);
  };
  useEffect(() => { loadData(); }, []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayStr = new Date().toISOString().slice(0, 10);

  const prevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const nextMonth = () => setViewDate(new Date(year, month + 1, 1));

  const getEventsForDay = (day: number) => {
    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return events.filter((e) => e.date === dateStr);
  };

  const handleCreateEvent = async () => {
    setSaving(true);
    const { error } = await supabase.from("calendar_events").insert(form);
    if (error) {
      toast("error", "Événement non créé", error.message);
      setSaving(false);
      return;
    }
    toast("success", "Événement créé");
    setShowEventModal(false);
    setForm({ title: "", description: "", date: "", start_time: "09:00", end_time: "10:00", color: "#6366f1" });
    await loadData();
    setSaving(false);
  };

  const handleCreateCall = async () => {
    setSaving(true);
    const { error } = await supabase.from("call_bookings").insert(callForm);
    if (error) {
      toast("error", "Call non planifié", error.message);
      setSaving(false);
      return;
    }
    // Aucun lien de réunion n'est généré côté navigateur : seul un lien
    // éventuellement renvoyé par la base peut être affiché.
    toast("success", "Call enregistré");
    setShowCallModal(false);
    setCallForm({ with_name: "", with_email: "", with_role: "client", title: "", description: "", date: "", start_time: "10:00", end_time: "10:30" });
    await loadData();
    setSaving(false);
  };

  const handleDeleteEvent = async (id: string) => {
    const { error } = await supabase.from("calendar_events").delete().eq("id", id);
    if (error) {
      toast("error", "Suppression impossible", error.message);
      return;
    }
    toast("success", "Événement supprimé");
    await loadData();
  };

  const handleCancelCall = async (id: string) => {
    const { error } = await supabase.from("call_bookings").delete().eq("id", id);
    if (error) {
      toast("error", "Annulation impossible", error.message);
      return;
    }
    toast("success", "Call annulé");
    await loadData();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <CalendarIcon className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h1 className="font-grotesk text-2xl font-bold">Calendrier</h1>
            <p className="text-foreground/50 text-sm">Gérez vos événements et calls</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" className="gap-2" onClick={() => { setSelectedDay(null); setShowCallModal(true); }}>
            <Phone className="w-4 h-4" /> Planifier un call
          </Button>
          <Button size="sm" className="gap-2" onClick={() => { setSelectedDay(null); setShowEventModal(true); }}>
            <Plus className="w-4 h-4" /> Événement
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <GlassCard className="p-6">
            <div className="flex items-center justify-between mb-6">
              <button onClick={prevMonth} className="p-2 rounded-lg hover:bg-foreground/10 transition-colors"><ChevronLeft className="w-5 h-5" /></button>
              <h2 className="font-grotesk text-lg font-semibold">{MONTHS[month]} {year}</h2>
              <button onClick={nextMonth} className="p-2 rounded-lg hover:bg-foreground/10 transition-colors"><ChevronRight className="w-5 h-5" /></button>
            </div>

            <div className="grid grid-cols-7 mb-2">
              {DAYS.map((d) => <div key={d} className="text-center text-xs text-foreground/60 font-medium py-2">{d}</div>)}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: firstDay }).map((_, i) => <div key={`e${i}`} className="aspect-square p-1" />)}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const dayEvents = getEventsForDay(day);
                const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isToday = dateStr === todayStr;
                return (
                  <button
                    key={day}
                    onClick={() => { setSelectedDay(dateStr); setForm({ ...form, date: dateStr }); }}
                    className={cn(
                      "aspect-square p-1 rounded-lg text-sm transition-colors relative hover:bg-foreground/5",
                      isToday ? "bg-purple-500/20 text-purple-300 font-bold" : "text-foreground/70"
                    )}
                  >
                    <span className={cn("inline-flex items-center justify-center w-7 h-7 rounded-full", isToday && "bg-purple-500 text-foreground")}>{day}</span>
                    {dayEvents.length > 0 && (
                      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                        {dayEvents.slice(0, 3).map((e) => <div key={e.id} className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: e.color || "#6366f1" }} />)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </GlassCard>

          {selectedDay && (
            <GlassCard className="p-6 mt-6">
              <h3 className="font-grotesk font-semibold mb-4">
                Événements du {new Date(selectedDay + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
              </h3>
              {events.filter((e) => e.date === selectedDay).length === 0 ? (
                <p className="text-sm text-foreground/60 py-4 text-center">Aucun événement ce jour</p>
              ) : (
                <div className="space-y-2">
                  {events.filter((e) => e.date === selectedDay).map((e) => (
                    <div key={e.id} className="flex items-center gap-3 p-3 rounded-xl bg-foreground/5">
                      <div className="w-1 h-10 rounded-full shrink-0" style={{ backgroundColor: e.color || "#6366f1" }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium">{e.title}</p>
                          {e.type === "call" && <Badge className="text-[10px] bg-emerald-500/10 text-emerald-400">Call</Badge>}
                        </div>
                        <p className="text-xs text-foreground/60">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {e.start_time} - {e.end_time}
                        </p>
                        {e.description && <p className="text-xs text-foreground/60 mt-0.5">{e.description}</p>}
                      </div>
                      <button onClick={() => handleDeleteEvent(e.id)} className="p-1.5 rounded-lg hover:bg-foreground/10 text-foreground/50 hover:text-red-400 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 mt-4">
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setForm({ ...form, date: selectedDay }); setShowEventModal(true); }}>
                  <Plus className="w-3.5 h-3.5" /> Ajouter un événement
                </Button>
                <Button size="sm" variant="outline" className="gap-1.5 text-xs" onClick={() => { setCallForm({ ...callForm, date: selectedDay }); setShowCallModal(true); }}>
                  <Phone className="w-3.5 h-3.5" /> Planifier un call
                </Button>
              </div>
            </GlassCard>
          )}
        </div>

        <div className="space-y-4">
          <GlassCard className="p-5">
            <h3 className="font-grotesk font-semibold mb-3 flex items-center gap-2"><Phone className="w-4 h-4 text-emerald-400" /> Calls à venir</h3>
            {calls.filter((c) => c.status === "scheduled").length === 0 ? (
              <p className="text-xs text-foreground/60 text-center py-4">Aucun call planifié</p>
            ) : (
              <div className="space-y-2">
                {calls.filter((c) => c.status === "scheduled").map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-foreground/5">
                    <div className="flex items-center gap-2 mb-1">
                      <Video className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <p className="text-sm font-medium truncate">{c.title}</p>
                    </div>
                    <p className="text-xs text-foreground/60">
                      {new Date(c.date + "T12:00:00").toLocaleDateString("fr-FR")} · {c.start_time}
                    </p>
                    <p className="text-xs text-foreground/60">{c.with_name} ({c.with_role})</p>
                    <div className="flex gap-1.5 mt-2">
                      {c.meeting_link ? (
                        <a href={c.meeting_link} target="_blank" rel="noopener noreferrer" className="text-xs flex items-center gap-1 text-purple-400 hover:text-purple-300">
                          <ExternalLink className="w-3 h-3" /> Rejoindre
                        </a>
                      ) : (
                        <span className="text-xs text-foreground/50">Lien de réunion non disponible</span>
                      )}
                      <button onClick={() => handleCancelCall(c.id)} className="text-xs text-red-400 hover:text-red-300 ml-auto">Annuler</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </GlassCard>
        </div>
      </div>

      <Dialog open={showEventModal} onOpenChange={(o) => { if (!o) setShowEventModal(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><CalendarIcon className="w-5 h-5" /> Nouvel événement</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Input placeholder="Titre" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Input placeholder="Description (optionnelle)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            <div className="flex gap-2">
              <div className="flex-1"><label className="text-xs text-foreground/50 block mb-1">Début</label><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
              <div className="flex-1"><label className="text-xs text-foreground/50 block mb-1">Fin</label><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
            </div>
            <div>
              <label className="text-xs text-foreground/50 block mb-1">Couleur</label>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button key={c} onClick={() => setForm({ ...form, color: c })} className={cn("w-7 h-7 rounded-full border-2 transition-all", form.color === c ? "border-foreground scale-110" : "border-transparent")} style={{ backgroundColor: c }} />
                ))}
              </div>
            </div>
            <Button className="w-full gap-2" onClick={handleCreateEvent} disabled={saving || !form.title || !form.date}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Check className="w-4 h-4" /> Créer</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showCallModal} onOpenChange={(o) => { if (!o) setShowCallModal(false); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Phone className="w-5 h-5" /> Planifier un call</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs text-foreground/50 block mb-1">Type</label>
              <div className="flex gap-2">
                {(["client", "team", "support"] as const).map((role) => (
                  <button key={role} onClick={() => setCallForm({ ...callForm, with_role: role })} className={cn("px-3 py-1.5 rounded-lg text-xs font-medium border transition-all", callForm.with_role === role ? "bg-purple-500/20 text-purple-300 border-purple-500/30" : "bg-foreground/5 text-foreground/50 border-foreground/10")}>
                    {role === "client" ? "Client" : role === "team" ? "Équipe" : "Support"}
                  </button>
                ))}
              </div>
            </div>
            <Input placeholder="Avec qui ? (nom)" value={callForm.with_name} onChange={(e) => setCallForm({ ...callForm, with_name: e.target.value })} />
            <Input placeholder="Email (optionnel)" type="email" value={callForm.with_email} onChange={(e) => setCallForm({ ...callForm, with_email: e.target.value })} />
            <Input placeholder="Titre du call" value={callForm.title} onChange={(e) => setCallForm({ ...callForm, title: e.target.value })} />
            <Input placeholder="Description (optionnelle)" value={callForm.description} onChange={(e) => setCallForm({ ...callForm, description: e.target.value })} />
            <Input type="date" value={callForm.date} onChange={(e) => setCallForm({ ...callForm, date: e.target.value })} />
            <div className="flex gap-2">
              <div className="flex-1"><label className="text-xs text-foreground/50 block mb-1">Début</label><Input type="time" value={callForm.start_time} onChange={(e) => setCallForm({ ...callForm, start_time: e.target.value })} /></div>
              <div className="flex-1"><label className="text-xs text-foreground/50 block mb-1">Fin</label><Input type="time" value={callForm.end_time} onChange={(e) => setCallForm({ ...callForm, end_time: e.target.value })} /></div>
            </div>
            <Button className="w-full gap-2" onClick={handleCreateCall} disabled={saving || !callForm.title || !callForm.with_name || !callForm.date}>
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Video className="w-4 h-4" /> Planifier le call</>}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
