"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SelectOption = {
  value: string;
  label: string;
};

export function Select({
  id,
  value,
  onChange,
  options,
  placeholder = "— vyber —",
  searchable = false,
  searchPlaceholder = "Hledat…",
  emptyText = "Nic nenalezeno.",
  className,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  disabled?: boolean;
}) {
  const autoId = useId();
  const listId = `${id ?? autoId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value) ?? null;

  const filtered = useMemo(() => {
    if (!searchable || !open) return options;
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((o) => o.label.toLowerCase().includes(needle));
  }, [options, query, searchable, open]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(next: string) {
    onChange(next);
    setOpen(false);
    setQuery("");
  }

  function openMenu() {
    if (disabled) return;
    setOpen(true);
    if (searchable) {
      setQuery("");
      queueMicrotask(() => inputRef.current?.focus());
    }
  }

  const triggerClass = cn(
    "relative flex h-10 w-full items-center rounded-md border border-border bg-card text-left text-base transition md:text-sm",
    "focus-within:ring-2 focus-within:ring-ring",
    "disabled:cursor-not-allowed disabled:opacity-50",
    open && "ring-2 ring-ring",
  );

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      {searchable ? (
        <div className={triggerClass}>
          <input
            ref={inputRef}
            id={id}
            type="text"
            disabled={disabled}
            role="combobox"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            placeholder={selected ? selected.label : searchPlaceholder || placeholder}
            value={open ? query : selected?.label ?? ""}
            onChange={(e) => {
              setQuery(e.target.value);
              if (!open) setOpen(true);
            }}
            onFocus={() => {
              if (!open) openMenu();
            }}
            onClick={() => {
              if (!open) openMenu();
            }}
            className={cn(
              "h-full w-full min-w-0 flex-1 bg-transparent px-3 pr-10 text-base outline-none md:text-sm",
              "placeholder:text-muted-foreground",
              !open && !selected && "text-muted-foreground",
            )}
          />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label={open ? "Zavřít" : "Otevřít"}
            onClick={() => {
              if (open) {
                setOpen(false);
                setQuery("");
              } else {
                openMenu();
              }
            }}
            className="absolute top-0 right-0 flex h-full w-10 items-center justify-center text-muted-foreground hover:text-foreground"
          >
            <ChevronDown
              className={cn("size-4 transition", open && "rotate-180")}
            />
          </button>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            triggerClass,
            "px-3 pr-10",
            selected ? "text-foreground" : "text-muted-foreground",
          )}
        >
          <span className="min-w-0 flex-1 truncate">
            {selected?.label ?? placeholder}
          </span>
          <ChevronDown
            className={cn(
              "pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground transition",
              open && "rotate-180",
            )}
          />
        </button>
      )}

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-labelledby={id}
          className="absolute z-50 mt-1 max-h-64 w-full overflow-hidden rounded-md border border-border bg-card shadow-lg"
        >
          <ul className="max-h-64 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-sm text-muted-foreground">
                {emptyText}
              </li>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <li key={opt.value} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onClick={() => pick(opt.value)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition hover:bg-muted/70",
                        active && "bg-muted/50 font-medium text-foreground",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                      {active ? (
                        <Check className="size-3.5 shrink-0 text-primary" />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
