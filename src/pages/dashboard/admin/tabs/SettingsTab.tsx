import { useEffect, useState } from "react";
import { useAdmin } from "../AdminContext";
import { m } from "framer-motion";
import { Wrench, Clock, Globe, Megaphone, Smartphone, QrCode, Copy, CheckCheck, Loader2, CheckCircle, Ban, Sparkles } from "lucide-react";
import { GlassCard } from "../../../../components/GlassCard";
import { Button } from "../../../../components/ui/button";
import { supabase } from "../../../../lib/supabase";
import { cn } from "../../../../lib/utils";
import { getWaitlistConfig, readCachedWaitlistConfig, saveWaitlistConfig } from "../../../../lib/waitlist";
import type { WaitlistConfig } from "../../../../lib/types";

/** Réglages de la page bloquante (stockés dans global_feature_flags.waitlist). */
function WaitlistSettingsCard() {
  const { siteSettings, toast } = useAdmin();
  const [config, setConfig] = useState<WaitlistConfig>(() =>
    siteSettings.global_feature_flags?.waitlist?.config
      ? getWaitlistConfig(siteSettings.global_feature_flags)
      : readCachedWaitlistConfig(),
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Les réglages arrivent de Supabase après le montage initial.
  useEffect(() => {
    if (siteSettings.global_feature_flags?.waitlist?.config) {
      setConfig(getWaitlistConfig(siteSettings.global_feature_flags));
    }
  }, [siteSettings.global_feature_flags]);

  const update = <K extends keyof WaitlistConfig>(key: K, value: WaitlistConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    const { error } = await saveWaitlistConfig(config, siteSettings.global_feature_flags);
    setSaving(false);
    if (error) {
      toast("error", "Enregistrement impossible", error);
      return;
    }
    setSaved(true);
    toast("success", "✅ Liste d'attente enregistrée");
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <GlassCard className="p-6">
      <div className="flex items-center justify-between mb-4 gap-3">
        <div className="flex items-center gap-3">
          <div className={cn(
            "w-10 h-10 rounded-xl flex items-center justify-center",
            config.enabled ? "bg-purple-500/15 border border-purple-500/30" : "bg-foreground/5 border border-foreground/10",
          )}>
            <Sparkles className={cn("w-5 h-5", config.enabled ? "text-purple-400" : "text-foreground/50")} />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Liste d'attente</h3>
            <p className="text-xs text-foreground/60">Page bloquante + accès bêta administrateur</p>
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={config.enabled}
          aria-label="Activer la liste d'attente"
          onClick={() => update("enabled", !config.enabled)}
          className={cn(
            "relative w-12 h-6 shrink-0 rounded-full transition-colors",
            config.enabled ? "bg-purple-500" : "bg-foreground/20",
          )}
        >
          <div className={cn(
            "absolute top-1 w-4 h-4 rounded-full bg-foreground transition-transform",
            config.enabled ? "translate-x-7" : "translate-x-1",
          )} />
        </button>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-xs text-foreground/50 mb-1 block">Titre</label>
          <input
            value={config.title}
            onChange={(event) => update("title", event.target.value)}
            className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
          />
        </div>
        <div>
          <label className="text-xs text-foreground/50 mb-1 block">Description</label>
          <textarea
            value={config.description}
            onChange={(event) => update("description", event.target.value)}
            rows={2}
            className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-sm text-foreground focus:outline-none focus:border-purple-500/50 resize-none"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Date d'ouverture</label>
            <input
              type="datetime-local"
              value={config.targetDate}
              onChange={(event) => update("targetDate", event.target.value)}
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Libellé du bouton bêta</label>
            <input
              value={config.betaLabel}
              onChange={(event) => update("betaLabel", event.target.value)}
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <Button size="sm" onClick={() => void handleSave()} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
            {saving ? "Enregistrement..." : "Enregistrer"}
          </Button>
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
              <CheckCircle className="h-3.5 w-3.5" /> Enregistré
            </span>
          )}
        </div>
        <p className="text-[11px] text-foreground/40">
          Le bouton bêta demande une connexion administrateur puis un code de vérification en deux étapes.
        </p>
      </div>
    </GlassCard>
  );
}

export default function SettingsTab() {
  const { siteSettings, setSiteSettings, toast, totpStep, setTotpStep, totpSecret, totpQR, totpConfirmCode, setTotpConfirmCode, totpError, totpEnabled, totpLoading, handleTotpSetup, handleTotpEnable, handleTotpDisable, adminMsg, setAdminMsg } = useAdmin();

  // Toute écriture attend la réponse Supabase : aucun succès n'est affiché
  // tant que la base n'a pas confirmé l'enregistrement.
  const saveSettings = async (patch: Record<string, unknown>, successMessage: string): Promise<boolean> => {
    const { error } = await supabase.from("site_settings").update(patch).eq("id", 1);
    if (error) {
      toast("error", "Enregistrement impossible", error.message);
      return false;
    }
    toast("success", successMessage);
    return true;
  };

  return (
    <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
      {/* Maintenance Mode */}
      <GlassCard className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", siteSettings.maintenance_mode ? "bg-red-500/10 border border-red-500/20" : "bg-green-500/10 border border-green-500/20")}>
              <Wrench className={cn("w-5 h-5", siteSettings.maintenance_mode ? "text-red-400" : "text-green-400")} />
            </div>
            <div>
              <h3 className="font-grotesk font-semibold text-foreground">Mode Maintenance</h3>
              <p className="text-xs text-foreground/60">Activer/désactiver la maintenance du site</p>
            </div>
          </div>
          <button
            onClick={async () => {
              const newVal = !siteSettings.maintenance_mode;
              setSiteSettings({ ...siteSettings, maintenance_mode: newVal });
              const ok = await saveSettings(
                { maintenance_mode: newVal },
                newVal ? "Maintenance activée" : "Maintenance désactivée",
              );
              if (!ok) setSiteSettings({ ...siteSettings, maintenance_mode: !newVal });
            }}
            className={cn(
              "relative w-12 h-6 rounded-full transition-colors",
              siteSettings.maintenance_mode ? "bg-red-500" : "bg-foreground/20"
            )}
          >
            <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-foreground transition-transform", siteSettings.maintenance_mode ? "translate-x-7" : "translate-x-1")} />
          </button>
        </div>
        {siteSettings.maintenance_mode && (
          <div className="space-y-3">
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Message de maintenance</label>
              <textarea
                value={siteSettings.maintenance_message}
                onChange={(e: any) => setSiteSettings({ ...siteSettings, maintenance_message: e.target.value })}
                rows={2}
                className="w-full rounded-xl border border-foreground/10 bg-foreground/[0.03] px-3 py-2 text-sm text-foreground focus:outline-none focus:border-purple-500/50 resize-none"
              />
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Fin estimée (optionnel)</label>
              <input
                type="datetime-local"
                value={siteSettings.maintenance_end || ""}
                onChange={(e: any) => setSiteSettings({ ...siteSettings, maintenance_end: e.target.value || undefined })}
                className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
              />
            </div>
<Button size="sm" onClick={() => void saveSettings(
              { maintenance_message: siteSettings.maintenance_message, maintenance_end: siteSettings.maintenance_end },
              "Message de maintenance enregistré",
            )}>
              Enregistrer
            </Button>
          </div>
        )}
      </GlassCard>

      {/* Opening Timer */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Clock className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Timer d'ouverture / réouverture</h3>
            <p className="text-xs text-foreground/60">Planifier une ouverture ou réouverture du site</p>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Date d'ouverture</label>
            <input
              type="datetime-local"
              value={siteSettings.opening_timer || ""}
              onChange={(e: any) => setSiteSettings({ ...siteSettings, opening_timer: e.target.value || undefined })}
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Message d'ouverture</label>
            <input
              value={siteSettings.opening_message || ""}
              onChange={(e: any) => setSiteSettings({ ...siteSettings, opening_message: e.target.value })}
              placeholder="Ex: Réouverture le 15 juin à 10h00 !"
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50"
            />
          </div>
          {siteSettings.opening_timer && (
            <div className="glass rounded-lg p-3 text-sm">
              <Clock className="w-4 h-4 inline mr-2 text-purple-400" />
              <span className="text-foreground/70">Compte à rebours : </span>
              <span className="text-foreground font-mono">
                {(() => {
                  const diff = new Date(siteSettings.opening_timer!).getTime() - Date.now();
                  if (diff <= 0) return "Ouvert !";
                  const d = Math.floor(diff / 86400000);
                  const h = Math.floor((diff % 86400000) / 3600000);
                  const m = Math.floor((diff % 3600000) / 60000);
                  return `${d}j ${h}h ${m}m`;
                })()}
              </span>
            </div>
          )}
<Button size="sm" onClick={() => void saveSettings(
              { opening_timer: siteSettings.opening_timer, opening_message: siteSettings.opening_message },
              "⏰ Timer enregistré",
            )}>
            Enregistrer le timer
          </Button>
          {siteSettings.opening_timer && (
<Button size="sm" variant="outline" onClick={async () => {
              setSiteSettings({ ...siteSettings, opening_timer: undefined, opening_message: undefined });
              const ok = await saveSettings(
                { opening_timer: null, opening_message: null },
                "Timer effacé",
              );
              if (!ok) setSiteSettings((prev) => ({ ...prev, opening_timer: siteSettings.opening_timer, opening_message: siteSettings.opening_message }));
            }}>
              Effacer le timer
            </Button>
          )}
        </div>
      </GlassCard>

      <WaitlistSettingsCard />

      {/* Site Configuration */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Globe className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Configuration du site</h3>
            <p className="text-xs text-foreground/60">Nom, description et inscriptions</p>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Nom du site</label>
            <input value={siteSettings.site_name} onChange={(e: any) => setSiteSettings({ ...siteSettings, site_name: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50" />
          </div>
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Description du site</label>
            <input value={siteSettings.site_description} onChange={(e: any) => setSiteSettings({ ...siteSettings, site_description: e.target.value })} className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground focus:outline-none focus:border-purple-500/50" />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-foreground">Inscriptions ouvertes</p>
              <p className="text-xs text-foreground/60">Autoriser les nouveaux utilisateurs à s'inscrire</p>
            </div>
            <button
              onClick={async () => {
              const newVal = !siteSettings.registration_open;
              setSiteSettings({ ...siteSettings, registration_open: newVal });
              const ok = await saveSettings(
                { registration_open: newVal },
                newVal ? "Inscriptions ouvertes" : "Inscriptions fermées",
              );
              if (!ok) setSiteSettings({ ...siteSettings, registration_open: !newVal });
            }}
              className={cn("relative w-12 h-6 rounded-full transition-colors", siteSettings.registration_open ? "bg-green-500" : "bg-foreground/20")}
            >
              <div className={cn("absolute top-1 w-4 h-4 rounded-full bg-foreground transition-transform", siteSettings.registration_open ? "translate-x-7" : "translate-x-1")} />
            </button>
          </div>
<Button onClick={async () => {
              const ok = await saveSettings(
                { site_name: siteSettings.site_name, site_description: siteSettings.site_description },
                "Configuration enregistrée",
              );
              if (ok) {
                setAdminMsg("Configuration enregistrée");
                setTimeout(() => setAdminMsg(""), 2000);
              }
            }}>
            Enregistrer la config
          </Button>
          {adminMsg && <p className="text-xs text-emerald-400">{adminMsg}</p>}
        </div>
      </GlassCard>

      {/* Announcement Banner */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Megaphone className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Bannière d'annonce</h3>
            <p className="text-xs text-foreground/60">Afficher un message global à tous les utilisateurs</p>
          </div>
        </div>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-foreground/50 mb-1 block">Message (laisser vide pour désactiver)</label>
            <input
              value={siteSettings.announcement || ""}
              onChange={(e: any) => setSiteSettings({ ...siteSettings, announcement: e.target.value || undefined })}
              placeholder="Ex: Maintenance prévue le 15 mai..."
              className="w-full h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div className="flex items-center gap-3">
            <label className="text-xs text-foreground/50">Type :</label>
            {(["info", "warning", "success", "danger"] as const).map((type) => (
              <button
                key={type}
                onClick={() => setSiteSettings({ ...siteSettings, announcement_type: type })}
                className={cn(
                  "px-3 py-1 rounded-lg text-[10px] font-medium transition-all",
                  siteSettings.announcement_type === type || (!siteSettings.announcement_type && type === "info")
                    ? "bg-purple-500/20 text-purple-400 border border-purple-500/30"
                    : "bg-foreground/5 text-foreground/60 hover:text-foreground"
                )}
              >
                {type === "info" ? "Info" : type === "warning" ? "Warning" : type === "success" ? "Success" : "Danger"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
<Button size="sm" onClick={() => void saveSettings(
              { announcement: siteSettings.announcement, announcement_type: siteSettings.announcement_type || "info" },
              "📢 Annonce enregistrée",
            )}>
              <Megaphone className="w-4 h-4 mr-1" /> Publier l'annonce
            </Button>
            {siteSettings.announcement && (
<Button size="sm" variant="outline" onClick={async () => {
              setSiteSettings({ ...siteSettings, announcement: undefined, announcement_type: undefined });
              const ok = await saveSettings(
                { announcement: null, announcement_type: null },
                "Annonce supprimée",
              );
              if (!ok) setSiteSettings((prev) => ({ ...prev, announcement: siteSettings.announcement, announcement_type: siteSettings.announcement_type }));
            }}>
                Effacer
              </Button>
            )}
          </div>
          {siteSettings.announcement && (
            <div className={cn(
              "p-3 rounded-xl text-sm border",
              siteSettings.announcement_type === "warning" ? "bg-amber-500/10 border-amber-500/20 text-amber-300" :
              siteSettings.announcement_type === "danger" ? "bg-red-500/10 border-red-500/20 text-red-300" :
              siteSettings.announcement_type === "success" ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300" :
              "bg-purple-500/10 border-purple-500/20 text-purple-300"
            )}>
              <Megaphone className="w-4 h-4 inline mr-2" />
              {siteSettings.announcement}
            </div>
          )}
        </div>
      </GlassCard>

      {/* TOTP 2FA Security */}
      <GlassCard className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center">
            <Smartphone className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="font-grotesk font-semibold text-foreground">Sécurité 2FA</h3>
            <p className="text-xs text-foreground/60">Authentification à deux facteurs pour les administrateurs</p>
          </div>
        </div>

        {totpStep === "idle" && (
          <div className="space-y-3">
            <p className="text-sm text-foreground/60">
              {totpEnabled
                ? "✓ L'authentification à deux facteurs est activée sur votre compte."
                : "Ajoutez une couche de sécurité supplémentaire avec l'authentification à deux facteurs via Google Authenticator ou Authy."}
            </p>
            <div className="flex gap-2">
              {!totpEnabled ? (
                <Button size="sm" onClick={handleTotpSetup} className="gap-2">
                  <QrCode className="w-4 h-4" /> Activer la 2FA
                </Button>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setTotpStep("confirm")} className="gap-2 text-red-400 border-red-500/30 hover:bg-red-500/10">
                  Désactiver la 2FA
                </Button>
              )}
            </div>
          </div>
        )}

        {totpStep === "setup" && totpSecret && (
          <div className="space-y-4">
            <p className="text-sm text-foreground/60">
              Scannez le QR code avec votre application d'authentification (Google Authenticator, Authy, etc.)
            </p>
            <div className="flex justify-center">
              <div className="bg-foreground p-4 rounded-xl">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(totpQR)}`}
                  alt="TOTP QR Code"
                  className="w-48 h-48"
                />
              </div>
            </div>
            <div className="text-center">
              <p className="text-xs text-foreground/60 mb-2">Ou saisissez manuellement cette clé :</p>
              <div className="inline-flex items-center gap-2 bg-foreground/5 border border-foreground/10 rounded-lg px-3 py-2">
                <code className="text-xs font-mono text-purple-300">{totpSecret}</code>
                <button
                  onClick={() => { navigator.clipboard.writeText(totpSecret); toast("success", "Clé copiée !"); }}
                  className="text-foreground/50 hover:text-foreground/60"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div>
              <label className="text-xs text-foreground/50 mb-1 block">Confirmez le code à 6 chiffres</label>
              <div className="flex gap-2">
                <input
                  value={totpConfirmCode}
                  onChange={(e: any) => setTotpConfirmCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  onKeyDown={(e: any) => e.key === "Enter" && handleTotpEnable()}
                  placeholder="000000"
                  className="w-32 h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground font-mono text-center tracking-[4px] focus:outline-none focus:border-purple-500/50"
                />
                <Button size="sm" onClick={handleTotpEnable} disabled={totpConfirmCode.length !== 6 || totpLoading} className="gap-2">
                  {totpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCheck className="w-4 h-4" />}
                  Confirmer
                </Button>
              </div>
              {totpError && <p className="text-xs text-red-400 mt-1">{totpError}</p>}
            </div>
            <button
              onClick={() => setTotpStep("idle")}
              className="text-xs text-foreground/50 hover:text-foreground/50"
            >
              Annuler
            </button>
          </div>
        )}

        {totpStep === "confirm" && totpEnabled && (
          <div className="space-y-3">
            <p className="text-sm text-foreground/60">
              Pour désactiver la 2FA, saisissez un code valide depuis votre application d'authentification.
            </p>
            <div className="flex gap-2">
              <input
                value={totpConfirmCode}
                onChange={(e: any) => setTotpConfirmCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                onKeyDown={(e: any) => e.key === "Enter" && handleTotpDisable()}
                placeholder="000000"
                className="w-32 h-10 rounded-lg bg-foreground/5 border border-foreground/10 px-3 text-sm text-foreground font-mono text-center tracking-[4px] focus:outline-none focus:border-purple-500/50"
              />
              <Button size="sm" onClick={handleTotpDisable} disabled={totpConfirmCode.length !== 6 || totpLoading} className="gap-2 text-red-400 border-red-500/30">
                {totpLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                Désactiver
              </Button>
            </div>
            {totpError && <p className="text-xs text-red-400">{totpError}</p>}
            <button
              onClick={() => setTotpStep("idle")}
              className="text-xs text-foreground/50 hover:text-foreground/50"
            >
              Annuler
            </button>
          </div>
        )}

        {totpStep === "done" && (
          <div className="text-center py-4">
            <CheckCircle className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-sm text-foreground font-medium">
              {totpEnabled ? "2FA activée avec succès !" : "2FA désactivée."}
            </p>
          </div>
        )}
      </GlassCard>
    </m.div>
  );
}


