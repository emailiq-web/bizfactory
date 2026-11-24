import { useState, useRef, useEffect } from "react";
import { Send, Loader2, Sparkles, FileCode, User, Bot, AlertCircle, StopCircle } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "../../lib/utils";
import type { BuilderMessage } from "../../types/builder";
import { TypingDots, GlowingOrb, GenerationAnimation } from "../ui/generation-animation";

export function ChatPanel({ messages, loading, streaming, streamedText, error, onSend, onStop }: {
  messages: BuilderMessage[];
  loading: boolean;
  streaming: boolean;
  streamedText: string;
  error: string | null;
  onSend: (text: string) => void;
  onStop?: () => void;
}) {
  const [input, setInput] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = endRef.current?.parentElement;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200;
    if (isNearBottom) endRef.current?.scrollIntoView({ behavior: "instant" });
  }, [messages, streamedText]);

  const handleSend = () => {
    if (!input.trim() || loading) return;
    onSend(input.trim());
    setInput("");
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-3 py-2 border-b border-foreground/10 bg-foreground/[0.02] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-xs font-medium text-foreground/60">AI Chat</span>
        </div>
        {streaming && (
          <button
            onClick={onStop}
            className="flex items-center gap-1 px-2 py-1 rounded text-[10px] bg-red-500/10 text-red-400 hover:bg-red-500/20 transition"
          >
            <StopCircle className="w-3 h-3" /> Stop
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <div className="text-center py-12">
            <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center mx-auto mb-3">
              <Sparkles className="w-6 h-6 text-sky-400" />
            </div>
            <h3 className="font-semibold mb-1">AI App Builder</h3>
            <p className="text-sm text-foreground/50 max-w-xs mx-auto">
              Describe the app you want to build. I'll generate complete, production-ready code.
            </p>
            <p className="text-xs text-foreground/50 mt-2">
              Examples: ecommerce store, landing page, admin dashboard
            </p>
             <div className="mt-6 space-y-3 max-w-sm mx-auto">
               <p className="text-[10px] text-foreground/50 uppercase tracking-wider font-medium mb-2">Premium E-Commerce Templates</p>
               {[
                 { text: "👟 Nike-style Sneaker Store", desc: "Hero carousel, product grid, cart drawer, size selector" },
                 { text: "🏆 Supreme Streetwear Shop", desc: "Minimal drop-style store, sold-out badges, limited edition" },
                 { text: "💎 Luxury Jewelry Boutique", desc: "Elegant, minimalist, gold accents, product showcase" },
                 { text: "🎮 Gaming Merch Store", desc: "Bold, energetic, streamer merch style, animated CTAs" },
               ].map((item) => (
                 <button
                   key={item.text}
                   onClick={() => { onSend(item.text); }}
                   disabled={loading}
                   className="block w-full text-left px-4 py-3 rounded-xl bg-foreground/5 border border-foreground/10 hover:bg-sky-500/10 hover:border-sky-500/30 transition text-foreground/70 hover:text-foreground disabled:opacity-50 group"
                 >
                   <div className="text-sm font-medium">{item.text}</div>
                   <div className="text-[10px] text-foreground/60 mt-0.5 group-hover:text-foreground/50">{item.desc}</div>
                 </button>
               ))}
               
               <div className="pt-2 mt-3 border-t border-foreground/5">
                 <p className="text-[10px] text-foreground/50 uppercase tracking-wider font-medium mb-2">Other Templates</p>
                 {[
                   "Build a SaaS landing page with pricing table",
                   "Create an admin dashboard with charts and stats",
                 ].map((suggestion) => (
                   <button
                     key={suggestion}
                     onClick={() => { onSend(suggestion); }}
                     disabled={loading}
                     className="block w-full text-left text-xs px-3 py-2 mt-1 rounded-lg bg-foreground/3 border border-foreground/5 hover:bg-foreground/5 hover:border-foreground/10 transition text-foreground/50 hover:text-foreground/70 disabled:opacity-50"
                   >
                     {suggestion}
                   </button>
                 ))}
               </div>
             </div>
          </div>
        )}

        {messages.map((msg) => (
          <div key={msg.id} className={cn("flex", msg.role === "user" ? "justify-end" : "justify-start")}>
            <div className={cn(
              "max-w-[90%] rounded-2xl p-3 text-sm",
              msg.role === "user"
                ? "bg-sky-500/20 text-foreground border border-sky-500/30"
                : "bg-foreground/5 text-foreground/80",
            )}>
              <div className="flex items-center gap-2 mb-1.5">
                {msg.role === "assistant" ? (
                  <Bot className="w-3.5 h-3.5 text-sky-400" />
                ) : (
                  <User className="w-3.5 h-3.5 text-foreground/60" />
                )}
                <span className="text-[10px] text-foreground/50 font-medium uppercase">
                  {msg.role === "assistant" ? "AI" : "You"}
                </span>
              </div>
              <div className="prose prose-invert prose-xs max-w-none">
                <ReactMarkdown>{msg.text}</ReactMarkdown>
              </div>
              {msg.files && msg.files.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {msg.files.slice(0, 6).map((f) => (
                    <span key={f.path} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-foreground/5 text-[10px] text-foreground/50 border border-foreground/10">
                      <FileCode className="w-3 h-3" />
                      {f.path}
                    </span>
                  ))}
                  {msg.files.length > 6 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-foreground/5 text-[10px] text-foreground/50">
                      +{msg.files.length - 6} more
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {streaming && streamedText && (
          <div className="flex justify-start">
            <div className="bg-foreground/5 rounded-2xl p-3 text-sm text-foreground/80 max-w-[90%]">
              <div className="flex items-center gap-2 mb-1.5">
                <Bot className="w-3.5 h-3.5 text-sky-400" />
                <span className="text-[10px] text-foreground/50 font-medium uppercase">AI</span>
                <GlowingOrb className="ml-auto scale-50" />
              </div>
              <div className="prose prose-invert prose-xs max-w-none">
                <ReactMarkdown>{streamedText}</ReactMarkdown>
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
                <span className="text-[10px] text-sky-300/60">Generating...</span>
                <TypingDots />
              </div>
            </div>
          </div>
        )}

        {loading && !streaming && (
          <div className="flex justify-start w-full">
            <GenerationAnimation className="py-6" />
          </div>
        )}

        {error && (
          <div className="flex justify-center">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400">
              <AlertCircle className="w-3.5 h-3.5" />
              {error}
            </div>
          </div>
        )}

        <div ref={endRef} />
      </div>

      <div className="p-3 border-t border-foreground/10">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Describe the app you want to build..."
            disabled={loading}
            className="flex-1 bg-foreground/5 border border-foreground/10 rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-sky-500/50 transition disabled:opacity-50"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="p-2.5 rounded-lg bg-sky-500 hover:bg-sky-600 disabled:opacity-50 disabled:cursor-not-allowed transition flex items-center justify-center"
            title="Send"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
