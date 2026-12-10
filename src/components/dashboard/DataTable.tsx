import { cn } from "@/lib/utils";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  headerClassName?: string;
  cellClassName?: string;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  rowKey: (row: T) => string;
  emptyState?: React.ReactNode;
  isLoading?: boolean;
  caption?: string;
  minWidthClassName?: string;
  className?: string;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  emptyState,
  isLoading = false,
  caption,
  minWidthClassName = "min-w-[640px]",
  className,
}: DataTableProps<T>) {
  if (!isLoading && data.length === 0 && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-surface shadow-[var(--shadow-xs)]",
        className
      )}
    >
      <div
        data-lenis-prevent
        className="w-full overflow-x-auto overscroll-x-contain"
      >
        <table
          className={cn("w-full border-collapse text-left", minWidthClassName)}
        >
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-[var(--border-subtle)] bg-surface-muted/65">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--text-muted)] whitespace-nowrap",
                    column.align === "right" && "text-right",
                    column.headerClassName
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {isLoading
              ? Array.from({ length: 4 }).map((_, rowIndex) => (
                  <tr key={`skeleton-${rowIndex}`} className="animate-pulse">
                    {columns.map((column) => (
                      <td key={column.key} className="px-4 py-3.5">
                        <div className="h-4 w-24 rounded bg-surface-muted" />
                      </td>
                    ))}
                  </tr>
                ))
              : data.map((row) => (
                  <tr
                    key={rowKey(row)}
                    className="transition-colors hover:bg-ivory-soft/75"
                  >
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4 py-3.5 text-sm text-ink-900 align-middle",
                          column.align === "right" && "text-right",
                          column.cellClassName
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
