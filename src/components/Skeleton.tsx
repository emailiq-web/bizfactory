import { cn } from "../lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "rounded-xl skeleton-shimmer",
        className
      )}
    />
  );
}

export function StatCardSkeleton() {
  return (
    <div className="glass rounded-xl p-5 space-y-3">
      <Skeleton className="w-10 h-10" />
      <Skeleton className="w-16 h-6" />
      <Skeleton className="w-24 h-4" />
    </div>
  );
}

export function TableRowSkeleton({ cols = 6 }: { cols?: number }) {
  return (
    <div className="flex items-center gap-4 p-4 border-b border-foreground/5">
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton
          key={i}
          className={cn(
            "h-4",
            i === 0 ? "w-32 flex-1" : i === 1 ? "w-24" : i === 2 ? "w-16" : i === 3 ? "w-12" : "w-20"
          )}
        />
      ))}
    </div>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass rounded-xl p-5 space-y-4">
          <Skeleton className="w-full aspect-square" />
          <Skeleton className="w-3/4 h-5" />
          <Skeleton className="w-full h-4" />
          <Skeleton className="w-1/2 h-4" />
        </div>
      ))}
    </div>
  );
}

export function ChartSkeleton() {
  return (
    <div className="glass rounded-xl p-5 space-y-4">
      <Skeleton className="w-40 h-5" />
      <Skeleton className="w-full h-72" />
    </div>
  );
}