import * as React from "react";
import { cn } from "../../lib/utils";

interface ProgressProps extends React.HTMLAttributes<HTMLDivElement> {
  value?: number | null;
  max?: number;
}

const Progress = React.forwardRef<HTMLDivElement, ProgressProps>(
  ({ className, value, max = 100, ...props }, ref) => {
    const safeMax = max > 0 ? max : 100;
    const safeValue = Math.min(Math.max(value ?? 0, 0), safeMax);
    const pct = Math.round((safeValue / safeMax) * 100);

    return (
      <div
        ref={ref}
        className={cn("relative h-2 w-full overflow-hidden rounded-full bg-foreground/10", className)}
        {...props}
      >
        <div className="h-full rounded-full bg-primary transition-all duration-200" style={{ width: `${pct}%` }} />
      </div>
    );
  }
);
Progress.displayName = "Progress";

export { Progress };
