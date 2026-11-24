import { Navbar } from "../../components/Navbar";
import { Footer } from "../../components/Footer";
import { Shield } from "lucide-react";

export default function LegalNotice() {
  return (
    <div className="min-h-screen bg-black">
      <Navbar />
      <div className="relative pt-24 pb-20 px-4">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-20 right-20 w-72 h-72 bg-foreground/5 rounded-full blur-[128px] animate-pulse" />
        </div>

        <div className="relative z-10 max-w-3xl mx-auto animate-element">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 mb-4 px-4 py-1.5 border border-foreground/10 rounded-full">
              <Shield className="w-4 h-4 text-sky-400" />
              <span className="text-sm font-medium text-foreground/60">Légal</span>
            </div>
            <h1 className="font-grotesk text-4xl md:text-5xl font-bold text-foreground mb-4">
              Mentions Légales
            </h1>
          </div>

          <div className="space-y-6">
            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">Éditeur de la plateforme</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                BizFactory SAS<br />
                Au capital de 1 000 €<br />
                RCS Paris 987 654 321<br />
                Siège social : 128 Rue de Rivoli, 75001 Paris, France<br />
                N° TVA intracommunautaire : FR98987654321
              </p>
            </div>

            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">Directeur de la publication</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                Thomas Dubois, CEO de BizFactory SAS<br />
                Contact : contact@bizfactory.fr
              </p>
            </div>

            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">Hébergement</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                Supabase Inc.<br />
                970 Toftrees Ave., State College, PA 16803, USA<br />
                +1 814-205-4123<br />
                Site : https://supabase.com
              </p>
            </div>

            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">Propriété intellectuelle</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                L'ensemble de la plateforme BizFactory (design, code, marques, logos) est protégé par le droit d'auteur et le droit des marques. Toute reproduction ou utilisation sans autorisation est interdite.
              </p>
            </div>

            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">Contact</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                Email : contact@bizfactory.fr<br />
                Téléphone : +33 1 23 45 67 89<br />
                Formulaire : /contact
              </p>
            </div>

            <div className="glass rounded-xl p-6">
              <h2 className="font-grotesk font-semibold text-lg text-foreground mb-2">CNIL</h2>
              <p className="text-sm text-foreground/50 leading-relaxed">
                Conformément à la loi Informatique et Libertés et au RGPD, vous disposez d'un droit d'accès et de rectification sur vos données. Pour toute question : contact@bizfactory.fr. Notre numéro de déclaration CNIL sera communiqué lors de son obtention.
              </p>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
