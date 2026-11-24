import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "gradient-primary text-foreground",
        secondary: "bg-foreground/10 text-foreground/80",
        success: "bg-success/10 text-success border border-success/20",
        warning: "bg-warning/10 text-warning border border-warning/20",
        info: "bg-info/10 text-info border border-info/20",
        destructive: "bg-red-500/10 text-red-400 border border-red-500/20",
        outline: "border border-foreground/10 text-foreground/70",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

interface BadgeProps extends VariantProps<typeof badgeVariants> {
  className?: string;
  children: React.ReactNode;
  onClick?: React.MouseEventHandler<HTMLElement>;
}

function Badge({ className, variant, children, onClick }: BadgeProps) {
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cn(badgeVariants({ variant }), "cursor-pointer", className)}>
        {children}
      </button>
    );
  }
  return (
    <span className={cn(badgeVariants({ variant }), className)}>
      {children}
    </span>
  );
}

export { Badge };
