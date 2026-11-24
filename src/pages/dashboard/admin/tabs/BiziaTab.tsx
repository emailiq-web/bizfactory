import { useMemo, useState, type FormEvent } from "react";
import { m } from "framer-motion";
import { ArrowUpRight, Send, Sparkles } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import { answerAdminQuestion } from "../../../../lib/adminInsights";
import { useAdmin } from "../AdminContext";

const SUGGESTIONS = [
  "Combien de paiements ont été encaissés sur 30 jours ?",
  "Quelles licences sont expirées ?",
  "Quels clients faut-il aider en priorité ?",
  "Y a-t-il des tickets prioritaires ?",
  "Y a-t-il des webhooks en échec ?",
];

export default function BiziaTab({ onNavigate }: { onNavigate?: (tab: any) => void }) {
  const { users, allOrders, licenses, tickets, webhookLogs, redemptions, stores } = useAdmin();
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const input = useMemo(
    () => ({ users, orders: allOrders, licenses, tickets, webhookLogs, purchases: redemptions, stores }),
    [users, allOrders, licenses, tickets, webhookLogs, redemptions, stores],
  );
  const answer = useMemo(() => asked.trim() ? answerAdminQuestion(asked, input) : null, [asked, input]);

  const ask = (value: string) => {
    setQuestion(value);
    setAsked(value);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    ask(question);
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      <div className="admin-intro">
        <div>
          <span>ASSISTANT ADMIN</span>
          <h2>Bizia, en mode déterministe</h2>
          <p>Réponses calculées uniquement à partir des données admin autorisées. Aucune clé IA n'est exposée au navigateur.</p>
        </div>
        <div className="admin-intro-icon"><Sparkles size={24} /></div>
      </div>

      <GlassCard className="p-6">
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <Input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Posez une question sur les paiements, licences, clients..." aria-label="Question pour Bizia" className="min-w-[240px] flex-1" />
          <Button type="submit" disabled={!question.trim()} className="bg-purple-600 text-white hover:bg-purple-700">
            <Send className="mr-2 h-4 w-4" /> Demander
          </Button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => (
            <button key={suggestion} type="button" onClick={() => ask(suggestion)} className="rounded-full border border-[#e7e0f9] bg-white/70 px-3 py-1.5 text-[11px] text-foreground/65 hover:bg-white">
              {suggestion}
            </button>
          ))}
        </div>
      </GlassCard>

      {answer && (
        <GlassCard className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] font-bold tracking-[.15em] text-purple-500">RÉPONSE · PÉRIODE : {answer.period.toUpperCase()}</p>
            {answer.tab && (
              <button type="button" onClick={() => onNavigate?.(answer.tab)} className="flex items-center gap-1 text-xs text-purple-600 hover:underline">
                Ouvrir la rubrique <ArrowUpRight size={13} />
              </button>
            )}
          </div>
          <p className="font-grotesk mt-3 text-lg font-semibold text-foreground">{answer.answer}</p>
          {answer.bullets.length > 0 && (
            <ul className="mt-4 space-y-2">
              {answer.bullets.map((bullet) => (
                <li key={bullet} className="flex gap-2 text-sm text-foreground/70">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-purple-500" /> {bullet}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 text-[11px] text-foreground/45">Bizia ne dispose d'aucun accès réseau ni d'aucune clé secrète : les chiffres affichés sont recalculés à chaque question.</p>
        </GlassCard>
      )}
    </m.div>
  );
}
