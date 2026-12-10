"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { MOTION_VARIANTS } from "@/lib/motion";
import { cn } from "@/lib/utils";

export interface FilterOption {
  label: string;
  value: string;
}

interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: FilterOption[];
  className?: string;
  hideLabelPrefix?: boolean;
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  className,
  hideLabelPrefix = false,
}: FilterSelectProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${label}: ${selectedOption?.label ?? ""}`}
        className={cn(
          "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-[var(--border-default)] bg-surface px-3 text-left text-sm shadow-[var(--shadow-xs)] transition-colors hover:border-[var(--border-strong)] focus-visible:border-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20 cursor-pointer",
          open && "border-blue-600 ring-2 ring-ring/20"
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {!hideLabelPrefix && (
            <span className="shrink-0 text-xs font-medium text-[var(--text-muted)]">
              {label}:
            </span>
          )}
          <span className="truncate font-medium text-navy-900">
            {selectedOption?.label ?? "Select"}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150",
            open && "rotate-180"
          )}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={MOTION_VARIANTS.dropdown}
            role="listbox"
            aria-label={label}
            data-lenis-prevent
            className="absolute left-0 z-50 mt-1.5 max-h-64 w-full min-w-[210px] origin-top overflow-y-auto rounded-xl border border-[var(--border-default)] bg-surface p-1.5 shadow-[var(--shadow-lg)]"
          >
            {options.map((option) => {
              const selected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer",
                    selected
                      ? "bg-blue-50 text-blue-700"
                      : "text-[var(--text-secondary)] hover:bg-surface-muted hover:text-navy-900"
                  )}
                >
                  <span className="truncate">{option.label}</span>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
