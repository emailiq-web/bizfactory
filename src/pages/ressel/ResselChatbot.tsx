import { useEffect, useRef, useState, type FormEvent } from "react";
import { m } from "framer-motion";
import { AlertCircle, Bot, Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "../../components/ui/button";
import { cn } from "../../lib/utils";
import { invokeEdge } from "../../lib/edge";

type Message = { role: "user" | "assistant"; content: string };
const QUICK_PROMPTS = [
  "Comment calculer ma marge nette ?",
  "Aide-moi à rédiger une fiche produit.",
  "Comment organiser mon stock ?",
];

export default function ResselChatbot() {
  const [messages, setMessages] = useState<Message[]>([
    { role: "assistant", content: "Bonjour ! Je peux t’aider à organiser ton activité de revente. Je ne vois pas automatiquement tes stocks ou tes commandes : donne-moi les détails utiles dans ta question. PayPal et la crypto-monnaie ne sont pas intégrés." },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messageListRef.current?.scrollTo({ top: messageListRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, typing]);

  const handleSend = async (text = input) => {
    const content = text.trim().slice(0, 2_000);
    if (!content || typing) return;
    const userMessage: Message = { role: "user", content };
    const conversation = [...messages, userMessage].slice(-12);
    setMessages((current) => [...current, userMessage]);
    setInput("");
    setTyping(true);
    setError(null);
    try {
      const result = await invokeEdge<{ text: string }>("ressel-chat-assistant", {
        messages: conversation.map(({ role, content: messageContent }) => ({ role, content: messageContent })),
      });
      setMessages((current) => [...current, { role: "assistant", content: result.text }]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "La réponse n’a pas abouti. Réessaie dans un instant.");
    } finally {
      setTyping(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void handleSend();
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col h-[600px] rounded-2xl border border-foreground/10 overflow-hidden">
      <div className="flex items-center justify-between p-4 border-b border-foreground/10 bg-foreground/5">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-emerald-400" />
          <div><span className="font-medium text-foreground">Assistant Ressel</span><p className="text-[10px] text-foreground/45">Aide IA pour les revendeurs · Réponses de démonstration</p></div>
        </div>
        <Sparkles className="w-4 h-4 text-emerald-400" aria-label="Assistant IA" />
      </div>

      <div ref={messageListRef} aria-live="polite" className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message, index) => (
          <div key={`${index}-${message.role}`} className={cn("flex max-w-[85%] rounded-lg p-3", message.role === "user" ? "ml-auto bg-emerald-500/15" : "mr-auto bg-foreground/5 border border-foreground/10")}>
            <p className={cn("text-sm whitespace-pre-wrap break-words", message.role === "user" ? "text-emerald-200" : "text-foreground")}>{message.content}</p>
          </div>
        ))}
        {typing && <div className="mr-auto flex items-center gap-2 rounded-lg bg-foreground/5 p-3 text-xs text-foreground/50"><Loader2 className="w-3.5 h-3.5 animate-spin" />L’assistant prépare une réponse…</div>}
        {error && <div role="alert" className="mr-auto flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-xs text-amber-200"><AlertCircle className="w-4 h-4 shrink-0" />{error}</div>}
      </div>

      {messages.length === 1 && (
        <div className="px-4 pb-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => <button type="button" key={prompt} onClick={() => void handleSend(prompt)} disabled={typing} className="text-[11px] px-2.5 py-1.5 rounded-full border border-foreground/10 text-foreground/60 hover:text-emerald-300 hover:border-emerald-500/30 disabled:opacity-50">{prompt}</button>)}
        </div>
      )}

      <form onSubmit={submit} className="p-4 border-t border-foreground/10 bg-foreground/5">
        <div className="flex gap-2">
          <input value={input} onChange={(event) => setInput(event.target.value)} maxLength={2_000} disabled={typing} aria-label="Votre message" placeholder="Pose ta question…" className="flex-1 h-10 rounded-lg bg-foreground/10 border border-foreground/20 px-3 text-sm text-foreground focus:border-emerald-500/50 outline-none disabled:opacity-60" />
          <Button type="submit" disabled={!input.trim() || typing} className="px-4" aria-label="Envoyer le message"><Send className="w-4 h-4" /></Button>
        </div>
        <p className="mt-2 text-[10px] text-foreground/40">L’assistant n’accède pas à tes données de boutique et ne réalise aucune action à ta place.</p>
      </form>
    </m.div>
  );
}
