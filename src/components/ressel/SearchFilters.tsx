import { Search } from "lucide-react";
import { cn } from "../../lib/utils";

interface SearchFiltersProps {
  search: string;
  onSearchChange: (v: string) => void;
  filter: string;
  onFilterChange: (v: string) => void;
  filterOptions: { value: string; label: string }[];
  searchPlaceholder?: string;
  className?: string;
}

export function SearchFilters({
  search, onSearchChange, filter, onFilterChange,
  filterOptions, searchPlaceholder, className,
}: SearchFiltersProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-3", className)}>
      <div className="relative flex-1 max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/50" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder || "Rechercher..."}
          className="w-full bg-foreground/[0.04] border border-foreground/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-foreground placeholder:text-foreground/25 focus:outline-none focus:border-emerald-500/50 transition"
        />
      </div>
      <div className="flex items-center gap-1 p-1 rounded-xl bg-foreground/[0.04] border border-foreground/10">
        {filterOptions.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onFilterChange(opt.value)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition",
              filter === opt.value
                ? "bg-emerald-500/15 text-emerald-300"
                : "text-foreground/60 hover:text-foreground/60"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
