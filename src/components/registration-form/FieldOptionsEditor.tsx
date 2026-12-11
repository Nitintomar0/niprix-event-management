"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import {
  MAX_CHOICE_OPTIONS,
  MAX_OPTION_TEXT_LENGTH,
} from "@/lib/registration-form/validation";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface FieldOptionsEditorProps {
  fieldId: string;
  options: string[];
  onChange: (nextOptions: string[]) => void;
}

export function FieldOptionsEditor({
  fieldId,
  options,
  onChange,
}: FieldOptionsEditorProps) {
  const [newOption, setNewOption] = useState("");
  const [optionError, setOptionError] = useState<string | null>(null);

  const normalizedSet = new Set(
    options.map((opt) => opt.trim().toLowerCase())
  );

  const handleAddOption = () => {
    const trimmed = newOption.trim();
    if (!trimmed) {
      setOptionError("Option text cannot be empty.");
      return;
    }
    if (options.length >= MAX_CHOICE_OPTIONS) {
      setOptionError(`Maximum ${MAX_CHOICE_OPTIONS} options allowed.`);
      return;
    }
    if (normalizedSet.has(trimmed.toLowerCase())) {
      setOptionError(`"${trimmed}" is already in the options list.`);
      return;
    }

    setOptionError(null);
    onChange([...options, trimmed.slice(0, MAX_OPTION_TEXT_LENGTH)]);
    setNewOption("");
  };

  const handleEditOption = (idx: number, rawVal: string) => {
    const trimmedLower = rawVal.trim().toLowerCase();
    const isDuplicate = options.some(
      (opt, i) => i !== idx && opt.trim().toLowerCase() === trimmedLower
    );
    if (trimmedLower.length > 0 && isDuplicate) {
      setOptionError(`Duplicate option "${rawVal.trim()}" is not allowed.`);
    } else if (rawVal.trim().length === 0) {
      setOptionError("Choice options cannot be blank.");
    } else {
      setOptionError(null);
    }

    const next = options.map((opt, i) =>
      i === idx ? rawVal.slice(0, MAX_OPTION_TEXT_LENGTH) : opt
    );
    onChange(next);
  };

  const handleMoveOption = (idx: number, direction: "up" | "down") => {
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= options.length) return;
    const copy = [...options];
    const current = copy[idx];
    const swap = copy[targetIdx];
    if (current === undefined || swap === undefined) return;
    copy[idx] = swap;
    copy[targetIdx] = current;
    onChange(copy);
  };

  const handleRemoveOption = (idx: number) => {
    setOptionError(null);
    onChange(options.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-ivory-soft/65 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-ink-900">
            Custom Choice Options
          </p>
          <p className="text-[11px] text-[var(--text-muted)]">
            {options.length} configured (min 1 required, max {MAX_CHOICE_OPTIONS})
          </p>
        </div>
      </div>

      <div className="flex gap-2">
        <Input
          id={`add-option-${fieldId}`}
          value={newOption}
          maxLength={MAX_OPTION_TEXT_LENGTH}
          onChange={(e) => {
            setNewOption(e.target.value);
            if (optionError) setOptionError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAddOption();
            }
          }}
          placeholder="Add an option (e.g. First Year)"
          aria-label="New choice option"
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={options.length >= MAX_CHOICE_OPTIONS}
          onClick={handleAddOption}
          className="h-9 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </Button>
      </div>

      {optionError && (
        <p
          role="alert"
          className="text-[11px] font-medium text-[var(--status-error-text)]"
        >
          {optionError}
        </p>
      )}

      {options.length === 0 ? (
        <p className="rounded-lg border border-dashed border-amber-300 bg-amber-50/70 px-3 py-2.5 text-center text-[11px] font-medium text-amber-900">
          Add at least one valid option before saving this choice field.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {options.map((opt, idx) => (
            <li
              key={`${fieldId}-opt-${idx}`}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-surface px-2.5 py-1.5"
            >
              <span className="w-5 shrink-0 text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
                {idx + 1}.
              </span>
              <input
                type="text"
                value={opt}
                maxLength={MAX_OPTION_TEXT_LENGTH}
                onChange={(e) => handleEditOption(idx, e.target.value)}
                aria-label={`Option ${idx + 1}`}
                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-ink-900 focus:outline-none"
              />
              <button
                type="button"
                disabled={idx === 0}
                onClick={() => handleMoveOption(idx, "up")}
                aria-label={`Move option ${idx + 1} up`}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={idx === options.length - 1}
                onClick={() => handleMoveOption(idx, "down")}
                aria-label={`Move option ${idx + 1} down`}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-secondary)] hover:bg-surface-muted disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => handleRemoveOption(idx)}
                aria-label={`Remove option ${idx + 1}`}
                className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error-text)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
