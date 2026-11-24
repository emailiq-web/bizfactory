import { m } from "framer-motion";
import { AlertTriangle, X } from "lucide-react";
import { Button } from "./ui/button";
import { GlassCard } from "./GlassCard";

interface AdminSensitiveConfirmProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation préalable à toute action administrative sensible.
 * La preuve 2FA récente est vérifiée ensuite par le parent, avant exécution.
 */
export function AdminSensitiveConfirm({
  open,
  title,
  description,
  confirmLabel = "Continuer",
  onConfirm,
  onCancel,
}: AdminSensitiveConfirmProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-[#0b061c]/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title}>
      <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
        <GlassCard className="p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-red-500/10 text-red-500"><AlertTriangle size={20} /></span>
              <div>
                <h2 className="font-grotesk font-semibold text-foreground">{title}</h2>
                <p className="mt-2 text-sm text-foreground/70">{description}</p>
                <p className="mt-3 text-xs text-foreground/50">Une preuve 2FA récente sera demandée avant exécution.</p>
              </div>
            </div>
            <button type="button" onClick={onCancel} aria-label="Annuler" className="rounded-lg p-1 text-foreground/50 hover:bg-foreground/5 hover:text-foreground"><X size={18} /></button>
          </div>
          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" size="sm" variant="outline" onClick={onCancel}>Annuler</Button>
            <Button type="button" size="sm" className="bg-red-500 text-white hover:bg-red-600" onClick={onConfirm}>{confirmLabel}</Button>
          </div>
        </GlassCard>
      </m.div>
    </div>
  );
}
