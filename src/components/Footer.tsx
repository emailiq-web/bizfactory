import { Link } from "react-router-dom";
import { Zap } from "lucide-react";
import { useTranslation } from "../lib/i18n";

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="border-t border-foreground/10 py-12 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-4">
              <div className="w-6 h-6 gradient-primary rounded flex items-center justify-center">
                <Zap className="w-3 h-3 text-foreground" />
              </div>
              <span className="font-grotesk font-bold">BizFactory</span>
            </div>
            <p className="text-sm text-foreground/70">{t("footer.tagline")}</p>
          </div>
          <div>
            <h2 className="font-grotesk font-semibold text-sm mb-3">{t("footer.product")}</h2>
            <div className="space-y-2 text-sm text-foreground/70">
              <Link to="/pricing" className="block hover:text-foreground transition-colors">{t("footer.pricing")}</Link>
              <Link to="/packs" className="block hover:text-foreground transition-colors">{t("footer.packs")}</Link>
              <Link to="/enterprise" className="block hover:text-foreground transition-colors">{t("footer.enterprise")}</Link>
            </div>
          </div>
          <div>
            <h2 className="font-grotesk font-semibold text-sm mb-3">{t("footer.company")}</h2>
            <div className="space-y-2 text-sm text-foreground/70">
              <Link to="/blog" className="block hover:text-foreground transition-colors">{t("footer.blog")}</Link>
              <Link to="/contact" className="block hover:text-foreground transition-colors">{t("footer.contact")}</Link>
            </div>
          </div>
          <div>
            <h2 className="font-grotesk font-semibold text-sm mb-3">{t("footer.legal")}</h2>
            <div className="space-y-2 text-sm text-foreground/70">
              <Link to="/legal/mentions-legales" className="block hover:text-foreground transition-colors">{t("footer.legal_notice")}</Link>
              <Link to="/legal/confidentialite" className="block hover:text-foreground transition-colors">{t("footer.privacy")}</Link>
              <Link to="/legal/cgv" className="block hover:text-foreground transition-colors">{t("footer.terms")}</Link>
            </div>
          </div>
        </div>
        <div className="border-t border-foreground/10 pt-6 text-center text-sm text-foreground/70">
          {t("footer.copyright")}
        </div>
      </div>
    </footer>
  );
}
