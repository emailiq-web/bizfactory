import { useState, useRef, useEffect } from "react";
import { m, AnimatePresence } from "framer-motion";
import { MessageCircle, X, Send, Bot, User, Loader2 } from "lucide-react";
import { Input } from "./ui/input";
import { useTranslation } from "../lib/i18n";
import { cn } from "../lib/utils";

interface ChatMessage {
  id: string;
  role: "bot" | "user";
  text: string;
}

const botResponses = [
  "Je peux vous aider avec la création de boutique, les packs, ou les paramètres du compte.",
  "Bien sûr ! Voici comment configurer votre première boutique...",
  "Avez-vous besoin d'aide avec le générateur IA ?",
  "Les packs sont disponibles dans la section Packs du menu.",
  "Je vais vous guider pas à pas pour paramétrer vos produits.",
];

export function ChatWidget() {
  const { t, lang } = useTranslation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: "init", role: "bot", text: t("chat.hello") },
  ]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg: ChatMessage = { id: `u_${Date.now()}`, role: "user", text: input.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setTyping(true);
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1500));
    const botMsg: ChatMessage = {
      id: `b_${Date.now()}`,
      role: "bot",
      text: lang === "fr"
        ? botResponses[Math.floor(Math.random() * botResponses.length)]
        : "I can help you with store creation, packs, or account settings.",
    };
    setMessages((prev) => [...prev, botMsg]);
    setTyping(false);
  };

  return (
    <>
      <button
        type="button"
        aria-label={open ? "Fermer l'assistant Bizia" : "Ouvrir l'assistant Bizia"}
        onClick={() => setOpen(!open)}
        className={cn(
          "fixed bottom-24 right-6 z-50 w-14 h-14 rounded-full gradient-primary text-foreground shadow-lg shadow-sky-500/25 flex items-center justify-center transition-all hover:scale-105 lg:bottom-6",
          open && "scale-0"
        )}
      >
        <MessageCircle className="w-6 h-6" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            className="fixed bottom-24 right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl overflow-hidden shadow-2xl shadow-sky-500/10 border border-sky-500/20 lg:bottom-6"
            style={{ background: "#0a0a1a" }}
          >
            <div className="flex items-center justify-between p-4 border-b border-foreground/5">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full gradient-primary flex items-center justify-center">
                  <Bot className="w-4 h-4 text-foreground" />
                </div>
                <div>
                  <p className="text-sm font-medium">{t("chat.title")}</p>
                  <p className="text-[10px] text-green-400">● En ligne</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="text-foreground/70 hover:text-foreground">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="h-[400px] overflow-y-auto p-4 space-y-3">
              {messages.map((msg) => (
                <div key={msg.id} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
                  <div className={cn(
                    "flex gap-2 max-w-[80%]",
                    msg.role === "user" && "flex-row-reverse"
                  )}>
                    <div className={cn(
                      "w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-1",
                      msg.role === "bot" ? "gradient-primary" : "bg-sky-500/20"
                    )}>
                      {msg.role === "bot" ? <Bot className="w-3.5 h-3.5" /> : <User className="w-3.5 h-3.5" />}
                    </div>
                    <div className={cn(
                      "rounded-xl px-3 py-2 text-sm",
                      msg.role === "user"
                        ? "bg-sky-500/20 text-foreground"
                        : "bg-foreground/5 text-foreground/80"
                    )}>
                      {msg.text}
                    </div>
                  </div>
                </div>
              ))}
              {typing && (
                <div className="flex items-center gap-2 text-sm text-foreground/70">
                  <div className="w-7 h-7 rounded-full gradient-primary flex items-center justify-center">
                    <Bot className="w-3.5 h-3.5" />
                  </div>
                  <Loader2 className="w-3 h-3 animate-spin" /> {t("chat.typing")}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            <div className="p-4 border-t border-foreground/5">
              <div className="flex gap-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={t("chat.placeholder")}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  className="text-sm"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim()}
                  className="px-3 py-2 rounded-lg gradient-primary text-foreground disabled:opacity-50 transition-opacity shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}
