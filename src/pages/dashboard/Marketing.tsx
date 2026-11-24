import { useState } from "react";
import { Megaphone, Sparkles, Camera, MessageCircle, Globe, Video, Mail, Copy, RefreshCw, Check, AtSign } from "lucide-react";
import { GlassCard } from "../../components/GlassCard";
import { cn } from "../../lib/utils";
import { useTranslation } from "../../lib/i18n";
import { Badge } from "../../components/ui/badge";

const packs = [
  { id: "fashion", label: "Fashion Empire", emoji: "🔥" },
  { id: "tech", label: "Tech Gadgets Pro", emoji: "⚡" },
  { id: "wellness", label: "Wellness Studio", emoji: "💚" },
  { id: "home", label: "Home & Living", emoji: "🏠" },
];

const socialPlatforms = [
  { id: "instagram", label: "Instagram", icon: Camera, color: "text-pink-400", bg: "bg-pink-500/10 border-pink-500/20" },
  { id: "twitter", label: "Twitter / X", icon: MessageCircle, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
  { id: "facebook", label: "Facebook", icon: Globe, color: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/20" },
  { id: "tiktok", label: "TikTok", icon: Video, color: "text-foreground", bg: "bg-foreground/5 border-foreground/10" },
];

const socialContents: Record<string, string[]> = {
  instagram: ["✨ NEW DROP ALERT ✨\n\nOur latest collection has arrived!\n\n🔗 Link in bio to shop\n\n#NewCollection #StyleInspo", "🔥 Best Seller Alert 🔥\n\nOur signature piece is flying off the shelves!\n\n📸 Tag us in your fits for a chance to be featured."],
  twitter: ["Your style says a lot about you. Make sure it's saying the right things. 🖤\n\nShop the new collection →", "We're obsessed with this fit. Are you? 👇"],
  facebook: ["🎉 Big news! Our brand new collection just dropped!\n\nSwipe through to see our top picks. Which one's your favorite? 👇", "Customer Spotlight ⭐\n\nLook at this amazing styling by one of our customers!"],
  tiktok: ["POV: You just found your new favorite brand. 🖤\n\n#FashionTikTok #OOTD #StyleInspo", "Stop scrolling! 🛑 You NEED to see this.\n\n5 outfits, 1 piece. Here's how to style it."],
};

const emailSequence = [
  { day: "J+0", subject: "Welcome to the Family! 🎉", body: "Hi {{name}},\n\nWelcome! We're so excited to have you on board. Your journey with us starts now.\n\nHere's what you can expect:\n• Exclusive access to new arrivals\n• Members-only discounts\n• Style inspiration and tips\n\nStay tuned!\nThe Team" },
  { day: "J+2", subject: "Our Story & Mission ✨", body: "Hi {{name}},\n\nEvery brand has a story. Ours began with a simple mission: to bring you products that inspire confidence and joy.\n\nWe're not just about products — we're about building a community.\n\nWant to learn more? Reply to this email!\nThe Team" },
  { day: "J+4", subject: "Our Bestsellers ⭐", body: "Hi {{name}},\n\nReady to discover what everyone's talking about?\n\n⭐ Our signature piece — loved by thousands\n⭐ The fan favorite — perfect for any occasion\n⭐ Rising star — gaining popularity fast\n\nHappy shopping!\nThe Team" },
  { day: "J+7", subject: "Special Offer Inside! 💫", body: "Hi {{name}},\n\nAs a thank you, here's an exclusive discount:\n\n✨ 15% OFF your next order ✨\n\nUse code: WELCOME15 at checkout.\n\nValid for 7 days!\nThe Team" },
];

export default function Marketing() {
  const { t } = useTranslation();
  const [selectedPack, setSelectedPack] = useState("fashion");
  const [contentType, setContentType] = useState<"social" | "email">("social");
  const [generated, setGenerated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [rotated, setRotated] = useState<Record<string, boolean>>({});

  const handleGenerate = async () => {
    setLoading(true);
    await new Promise((r) => setTimeout(r, 1200));
    setGenerated(true);
    setLoading(false);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
          <Megaphone className="w-5 h-5 text-purple-400" />
        </div>
        <div>
          <h1 className="font-grotesk text-2xl font-bold">{t("marketing.title")}</h1>
          <p className="text-foreground/50 text-sm">{t("marketing.subtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left panel */}
        <div className="lg:col-span-1">
          <GlassCard className="p-5">
            <h3 className="font-grotesk font-semibold text-sm mb-4">{t("marketing.config")}</h3>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-foreground/50 block mb-2">{t("marketing.pack")}</label>
                <div className="space-y-1.5">
                  {packs.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedPack(p.id)}
                      className={cn(
                        "w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all",
                        selectedPack === p.id
                          ? "bg-purple-500/10 border border-purple-500/30 text-purple-300"
                          : "glass text-foreground/50 hover:text-foreground"
                      )}
                    >
                      <span>{p.emoji}</span>
                      <span className="flex-1 text-left">{p.label}</span>
                      {selectedPack === p.id && <Check className="w-3 h-3 text-purple-400" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-foreground/50 block mb-2">{t("marketing.type")}</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setContentType("social")}
                    className={cn("flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs transition-all",
                      contentType === "social" ? "gradient-primary text-foreground" : "glass text-foreground/50")}
                  >
                      <AtSign className="w-3 h-3" /> {t("marketing.social")}
                  </button>
                  <button
                    onClick={() => setContentType("email")}
                    className={cn("flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs transition-all",
                      contentType === "email" ? "gradient-primary text-foreground" : "glass text-foreground/50")}
                  >
                      <Mail className="w-3 h-3" /> {t("marketing.email")}
                  </button>
                </div>
              </div>

              <button
                onClick={handleGenerate}
                disabled={loading}
                className="w-full py-2.5 rounded-xl gradient-primary text-foreground text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                {loading ? t("marketing.generating") : t("marketing.generate")}
              </button>
            </div>
          </GlassCard>
        </div>

        {/* Right content */}
        <div className="lg:col-span-3">
          {!generated && !loading ? (
            <GlassCard className="p-12 text-center">
              <Megaphone className="w-12 h-12 mx-auto mb-4 text-foreground/20" />
              <h3 className="font-grotesk text-lg font-semibold mb-2">{t("marketing.empty_title")}</h3>
              <p className="text-foreground/50 text-sm">{t("marketing.empty_desc")}</p>
            </GlassCard>
          ) : loading ? (
            <GlassCard className="p-12 text-center">
              <div className="w-16 h-16 mx-auto mb-4 gradient-primary rounded-full flex items-center justify-center animate-pulse-glow">
                <Sparkles className="w-8 h-8 text-foreground" />
              </div>
              <p className="text-foreground/60">{t("marketing.generating_title")}</p>
            </GlassCard>
          ) : contentType === "social" ? (
            <div className="space-y-4">
              {socialPlatforms.map((platform) => {
                const Icon = platform.icon;
                const baseContents = socialContents[platform.id] || [];
                const contents = rotated[platform.id] ? [...baseContents].reverse() : baseContents;
                return (
                  <GlassCard key={platform.id} className="p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", platform.bg)}>
                          <Icon className={cn("w-4 h-4", platform.color)} />
                        </div>
                        <h3 className="font-grotesk font-semibold text-sm">{platform.label}</h3>
                        <Badge variant="outline" className="text-[10px]">{packs.find((p) => p.id === selectedPack)?.label}</Badge>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {contents.map((content, i) => (
                        <div key={i} className="glass rounded-xl p-4 relative group">
                          <pre className="text-sm text-foreground/70 whitespace-pre-wrap font-body">{content}</pre>
                          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleCopy(content, `${platform.id}-${i}`)} className="p-1.5 rounded-lg bg-foreground/10 hover:bg-foreground/20 transition-colors">
                              {copied === `${platform.id}-${i}` ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5 text-foreground/50" />}
                            </button>
                            <button
                              type="button"
                              aria-label="Régénérer les variantes"
                              onClick={() => setRotated((prev) => ({ ...prev, [platform.id]: !prev[platform.id] }))}
                              className="p-1.5 rounded-lg bg-foreground/10 hover:bg-foreground/20 transition-colors"
                            >
                              <RefreshCw className="w-3.5 h-3.5 text-foreground/50" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </GlassCard>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {emailSequence.map((email, i) => (
                <GlassCard key={i} className="p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
                        <Mail className="w-4 h-4 text-purple-400" />
                      </div>
                      <Badge variant="outline">{email.day}</Badge>
                      <span className="text-sm font-medium">{email.subject}</span>
                    </div>
                    <button
                      onClick={() => handleCopy(email.body, `email-${i}`)}
                      className="p-1.5 rounded-lg hover:bg-foreground/10 transition-colors"
                    >
                      {copied === `email-${i}` ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4 text-foreground/50" />}
                    </button>
                  </div>
                  <pre className="text-sm text-foreground/60 whitespace-pre-wrap font-body">{email.body}</pre>
                </GlassCard>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

