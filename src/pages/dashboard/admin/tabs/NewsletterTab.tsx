import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { AlertTriangle, Mail } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";

export default function NewsletterTab() {
  const { t, newsletterSubject, setNewsletterSubject, newsletterBody, setNewsletterBody } = useAdmin();

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-6">
          <Mail className="w-5 h-5 text-purple-400" />
          <h2 className="font-grotesk font-semibold">{t("admin.newsletter.title")}</h2>
        </div>

        <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            L'envoi de newsletter n'est pas branché à un service d'email côté serveur.
            Aucun message n'est envoyé depuis cette page ; le brouillon ci-dessous n'est pas diffusé.
          </p>
        </div>

        <div className="space-y-4 max-w-2xl">
          <Input
            placeholder={t("admin.newsletter.subjectPlaceholder")}
            value={newsletterSubject}
            onChange={(e: any) => setNewsletterSubject(e.target.value)}
            className="text-sm"
          />
          <textarea
            placeholder={t("admin.newsletter.bodyPlaceholder")}
            value={newsletterBody}
            onChange={(e: any) => setNewsletterBody(e.target.value)}
            className="w-full min-h-[200px] rounded-xl bg-foreground/5 border border-foreground/10 px-4 py-3 text-sm text-foreground placeholder:text-foreground/50 outline-none focus-visible:ring-2 focus-visible:ring-[#c084fc]/70 focus-visible:border-[#c084fc]/60 resize-y"
          />
          <Button disabled title="Service d'envoi non configuré">
            <Mail className="w-4 h-4 mr-2" /> Envoi indisponible
          </Button>
        </div>
      </GlassCard>
    </m.div>
  );
}
