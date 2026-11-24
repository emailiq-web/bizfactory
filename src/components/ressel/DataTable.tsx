import { useState } from "react";
import { m } from "framer-motion";
import { GlassCard } from "../GlassCard";
import { Skeleton } from "../Skeleton";
import { cn } from "../../lib/utils";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface Column<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  render: (row: T, index: number) => React.ReactNode;
  cellClassName?: string;
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  isLoading?: boolean;
  emptyMessage?: string;
  rowKey: (row: T) => string;
  className?: string;
  pageSize?: number;
}

export function DataTable<T>({
  columns, data, isLoading, emptyMessage,
  rowKey, className, pageSize = 20,
}: DataTableProps<T>) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(data.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageData = data.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <GlassCard className={cn("overflow-hidden", className)}>
      {isLoading ? (
        <div className="p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-12 rounded-lg" />)}
        </div>
      ) : data.length === 0 ? (
        <div className="text-center py-12 text-foreground/50 text-sm">{emptyMessage || "Aucune donn\u00e9e"}</div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-foreground/[0.06] text-[11px] text-foreground/50 uppercase tracking-wider">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn(
                        "px-4 py-3 font-medium",
                        col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"
                      )}
                    >
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageData.map((row, i) => (
                  <m.tr
                    key={rowKey(row)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="border-b border-foreground/[0.04] hover:bg-foreground/[0.02] transition-colors"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          "px-4 py-3",
                          col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left",
                          col.cellClassName
                        )}
                      >
                        {col.render(row, safePage * pageSize + i)}
                      </td>
                    ))}
                  </m.tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-foreground/[0.06] text-xs text-foreground/60">
              <span>{data.length} total</span>
              <div className="flex items-center gap-2">
                <button
                  disabled={safePage === 0}
                  onClick={() => setPage(safePage - 1)}
                  className="p-1 rounded hover:bg-foreground/5 disabled:opacity-30"
                ><ChevronLeft className="w-4 h-4" /></button>
                <span>{safePage + 1} / {totalPages}</span>
                <button
                  disabled={safePage >= totalPages - 1}
                  onClick={() => setPage(safePage + 1)}
                  className="p-1 rounded hover:bg-foreground/5 disabled:opacity-30"
                ><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </>
      )}
    </GlassCard>
  );
}
