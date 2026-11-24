import * as React from "react";
import { cn } from "../../lib/utils";

interface TooltipProps {
  content: React.ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  children?: React.ReactNode;
  className?: string;
}

const Tooltip = React.forwardRef<HTMLDivElement, TooltipProps>(
  ({ content, side = "top", className, children }, ref) => {
    const sideStyles: Record<string, string> = {
      top: "bottom-full mb-2 left-1/2 -translate-x-1/2",
      bottom: "top-full mt-2 left-1/2 -translate-x-1/2",
      left: "right-full mr-2 top-1/2 -translate-y-1/2",
      right: "left-full ml-2 top-1/2 -translate-y-1/2",
    };

    return (
      <div ref={ref} className={cn("relative inline-flex", className)}>
        <div className="group/tooltip inline-flex">{children}</div>
        <span
          className={cn(
            "pointer-events-none absolute z-50 overflow-hidden rounded-md bg-foreground px-2.5 py-1.5 text-xs text-background opacity-0 transition-opacity duration-150 group-hover/tooltip:opacity-100",
            sideStyles[side]
          )}
        >
          {content}
        </span>
      </div>
    );
  }
);
Tooltip.displayName = "Tooltip";

export { Tooltip };
