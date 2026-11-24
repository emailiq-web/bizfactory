import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
  h?: number;
  w?: number | `${number}%` | "full";
}

export function Skeleton({ className, h = 16, w = "full" }: SkeletonProps) {
  return (
    <div
      role="presentation"
      className={cn(
        "animate-pulse rounded-lg bg-[#1a1a2e] border border-[#2a1a3e]/50",
        className
      )}
      style={{ height: h, width: w === "full" ? "100%" : typeof w === "number" ? `${w}px` : w }}
    />
  );
}

export function SkeletonText({ lines = 3, lastLineShorter = true }: { lines?: number; lastLineShorter?: boolean } = {}) {
  return (
    <div className="space-y-3">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          h={i === lines - 1 && lastLineShorter ? 12 : 16}
          w={i === lines - 1 && lastLineShorter ? "60%" : "full"}
        />
      ))}
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="bg-[#0a0912] border border-[#1a1a2e] rounded-xl p-6 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="w-10 h-10 rounded-lg bg-[#1a1a2e] animate-pulse" />
        <div className="flex-1 space-y-2">
          <Skeleton h={14} w="70%" />
          <Skeleton h={12} w="50%" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} h={100} w="full" />
        ))}
      </div>
      <SkeletonText lines={2} />
    </div>
  );
}

export function SkeletonTable({ rows = 4 }: { rows?: number } = {}) {
  return (
    <div className="bg-[#0a0912] border border-[#1a1a2e] rounded-xl overflow-hidden">
      <table className="w-full">
        <thead>
          <tr className="border-b border-[#1a1a2e]">
            {[0, 1, 2, 3].map((i) => (
              <th key={i} className="px-4 py-3 text-left text-xs font-bold text-[#5a4a6e] uppercase tracking-wider">
                <Skeleton h={12} w={(["60%", "40%", "30%", "20%"] as const)[i] || "full"} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, i) => (
            <tr key={i} className="border-b border-[#1a1a2e] animate-pulse">
              {[0, 1, 2, 3].map((j) => (
                <td key={j} className="px-4 py-3">
                  <Skeleton h={14} w={(["70%", "50%", "60%", "40%"] as const)[j] || "full"} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
