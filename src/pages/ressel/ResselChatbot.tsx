import { useState } from "react";
import { m } from "framer-motion";
import { Bot, Clock } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { cn } from "../../lib/utils";

const faqs = [
  { q: "Quel est votre délai de livraison ?", a: "Nos délais de livraison sont de 2 à 5 jours ouvrés selon votre destination." },
  { q: "Comment suivre ma commande ?", a: "Vous recevrez un email avec un lien de suivi dès l'expédition de votre colis." },
  { q: "Puis-je retourner un produit ?", a: "Oui, vous disposez de 14 jours pour retourner un produit non ouvert dans son emballage d'origine." },
  // Cohérent avec ResselPayments : aucun moyen non intégré n'est annoncé.
  { q: "Quels moyens de paiement acceptez-vous ?", a: "Les paiements sont traités par Stripe. Pour l'instant, seul le paiement par carte bancaire est disponible ; PayPal et la crypto-monnaie ne sont pas intégrés." },
];

export default function ResselChatbot() {
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([
    { role: "bot", text: "Bonjour ! Je suis votre assistant virtuel. Comment puis-je vous aider aujourd'hui ?" }
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg = { role: "user" as const, text: input };
    setMessages([...messages, userMsg]);
    setInput("");
    setTyping(true);
    try {
      await new Promise((r) => setTimeout(r, 1200));
      const faq = faqs.find((f) => input.toLowerCase().includes(f.q.split(" ").slice(0, 3).join(" "))) || faqs[0];
      setMessages([...messages, userMsg, { role: "bot", text: faq.a }]);
    } finally {
      setTyping(false);
    }
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col h-[600px]">
      <div className="flex items-center justify-between p-4 border-b border-foreground/10 bg-foreground/5">
        <div className="flex items-center gap-2">
          <Bot className="w-5 h-5 text-emerald-400" />
          <span className="font-medium text-foreground">Assistant Ressel</span>
        </div>
        <Badge className="h-6 w-6 p-0 text-[10px] bg-emerald-500 text-foreground"><Clock className="w-3 h-3" /></Badge>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={cn("flex gap-3 max-w-[80%] rounded-lg p-3", m.role === "user" ? "ml-auto text-right" : "mr-auto")}>
            <div className={cn("rounded-lg p-2 text-sm whitespace-pre-wrap break-words", m.role === "user" ? "bg-emerald-500/20 text-emerald-300" : "bg-foreground/5 border border-foreground/10 text-foreground")}>
              {m.text}
            </div>
          </div>
        ))}
        {typing && (
          <div className="ml-auto flex gap-1 max-w-[40%]">
            {[1,2,3].map((i) => (
              <div key={i} className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" style={{ animationDelay: `${i * 0.1}s` }} />
            ))}
          </div>
        )}
      </div>

      <div className="p-4 border-t border-foreground/10 bg-foreground/5">
        <div className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleSend()} placeholder="Tapez votre message..." className="flex-1 h-10 rounded-lg bg-foreground/10 border border-foreground/20 px-3 text-sm text-foreground focus:border-emerald-500/50 outline-none" />
          <Button onClick={handleSend} disabled={!input.trim() || typing} className="px-4">{typing ? "..." : "Envoyer"}</Button>
        </div>
        <div className="mt-2 flex gap-2">
          {faqs.slice(0, 4).map((f) => (
            <button key={f.q} onClick={() => { setInput(f.q); handleSend(); }} className="text-[10px] px-2 py-1 rounded bg-foreground/10 text-foreground/50 hover:text-emerald-400 transition-colors">
              {f.q}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[10px] text-foreground/40">
          Réponses de démonstration : renseigne les informations réelles de ta boutique avant de publier ce chatbot.
        </p>
      </div>
    </m.div>
  );
}
