import { cn } from "../../lib/utils";

const defaultStyles: Record<string, string> = {
  livré: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  expédié: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  "en attente": "bg-amber-500/10 text-amber-400 border-amber-500/20",
  remboursé: "bg-red-500/10 text-red-400 border-red-500/20",
  actif: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  rupture: "bg-red-500/10 text-red-400 border-red-500/20",
  archivé: "bg-foreground/5 text-foreground/50 border-foreground/10",
  inactif: "bg-foreground/5 text-foreground/50 border-foreground/10",
  fidèle: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
  régulier: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  nouveau: "bg-amber-500/10 text-amber-400 border-amber-500/20",
  perdu: "bg-red-500/10 text-red-400 border-red-500/20",
};

interface StatusBadgeProps {
  status: string;
  className?: string;
  styles?: Record<string, string>;
}

export function StatusBadge({ status, className, styles }: StatusBadgeProps) {
  const merged = { ...defaultStyles, ...styles };
  return (
    <span className={cn(
      "text-[10px] font-medium px-2 py-0.5 rounded-full border",
      merged[status.toLowerCase()] || "bg-foreground/5 text-foreground/60 border-foreground/10",
      className
    )}>
      {status}
    </span>
  );
}
