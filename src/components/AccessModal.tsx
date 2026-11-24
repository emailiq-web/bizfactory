import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Key, Mail, User, ArrowRight, Zap } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface AccessModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AccessModal({ open, onOpenChange }: AccessModalProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [licenseKey, setLicenseKey] = useState("");
  const navigate = useNavigate();

  const handleAccess = () => {
    if (!name.trim() || !email.trim() || !licenseKey.trim()) return;

    // Le front ne doit jamais écrire dans `license_keys` ni dans `profiles` :
    // l'activation est atomique côté serveur via la RPC `activate_license_key`,
    // qui décide de l'identité avec auth.uid(). On délègue donc à la page
    // canonique, qui gère compte, captcha et activation dans le bon ordre.
    const params = new URLSearchParams({
      key: licenseKey.trim().toUpperCase(),
      email: email.trim(),
      name: name.trim(),
    });
    onOpenChange(false);
    navigate(`/license-activation?${params.toString()}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 gradient-primary rounded-lg flex items-center justify-center">
              <Zap className="w-4 h-4 text-foreground" />
            </div>
            <DialogTitle className="font-grotesk">Accéder au Dashboard</DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <p className="text-sm text-foreground/50">Entre ta clé de licence pour accéder au tableau de bord.</p>

          <div>
            <label className="text-xs text-foreground/50 block mb-1">Nom</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
              <Input
                placeholder="Ton nom"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-foreground/50 block mb-1">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
              <Input
                type="email"
                placeholder="ton@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-foreground/50 block mb-1">Clé de licence</label>
            <div className="relative">
              <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
              <Input
                placeholder="XXXXX-XXXXX-XXXXX-XXXXX"
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value.toUpperCase())}
                className="pl-10 font-mono text-sm tracking-wider"
              />
            </div>
          </div>

          <p className="text-[11px] text-foreground/50">
            Pas encore de clé ?{" "}
            <button onClick={() => { onOpenChange(false); navigate("/pricing"); }} className="text-sky-400 hover:text-sky-300">
              Voir les offres
            </button>
          </p>

          <Button
            className="w-full gap-2"
            size="lg"
            onClick={handleAccess}
            disabled={!name.trim() || !email.trim() || !licenseKey.trim()}
          >
            Accéder au Dashboard <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
