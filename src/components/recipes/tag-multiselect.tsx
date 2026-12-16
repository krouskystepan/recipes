"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { cn, normalizeTagName, tagChipClass } from "@/lib/utils";

function normalize(name: string) {
  return normalizeTagName(name);
}

/** ASCII-ish key so Node SSR and the browser agree (avoids cs-locale hydration drift). */
function keyOf(name: string) {
  return normalize(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function TagMultiselect({
  options,
  value,
  onChange,
  id,
  placeholder = "Hledej existující štítek…",
}: {
  options: string[];
  value: string[];
  onChange: (tags: string[]) => void;
  id?: string;
  placeholder?: string;
}) {
  const [draft, setDraft] = useState("");

  const selectedKeys = useMemo(
    () => new Set(value.map(keyOf).filter(Boolean)),
    [value],
  );

  const catalog = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const name of [...options, ...value]) {
      const label = normalize(name);
      const key = keyOf(label);
      if (!label || seen.has(key)) continue;
      seen.add(key);
      list.push(label);
    }
    return list.sort((a, b) => keyOf(a).localeCompare(keyOf(b)));
  }, [options, value]);

  const draftLabel = normalize(draft);
  const draftKey = keyOf(draftLabel);
  const draftQuery = draftKey;

  const available = catalog.filter((name) => !selectedKeys.has(keyOf(name)));

  const filtered = useMemo(() => {
    if (!draftQuery) return available;
    return available.filter((name) => keyOf(name).includes(draftQuery));
  }, [available, draftQuery]);

  const exactExisting = draftKey
    ? catalog.find((c) => keyOf(c) === draftKey)
    : undefined;
  const canCreate =
    Boolean(draftLabel) &&
    !selectedKeys.has(draftKey) &&
    !exactExisting;

  function addTag(raw: string) {
    const label = normalize(raw);
    if (!label) return;
    const key = keyOf(label);
    if (selectedKeys.has(key)) {
      setDraft("");
      return;
    }
    const existing = catalog.find((c) => keyOf(c) === key);
    onChange([...value, existing ?? label]);
    setDraft("");
  }

  function removeTag(name: string) {
    const key = keyOf(name);
    onChange(value.filter((t) => keyOf(t) !== key));
  }

  function commitFromInput() {
    if (!draftLabel) return;
    if (exactExisting && !selectedKeys.has(draftKey)) {
      addTag(exactExisting);
      return;
    }
    // Prefer an existing tag that matches the typed filter.
    if (filtered.length > 0) {
      addTag(filtered[0]!);
      return;
    }
    // Only create a brand-new tag when nothing existing matches.
    if (canCreate) {
      addTag(draftLabel);
    }
  }

  return (
    <div className="space-y-3">
      <div
        className={cn(
          "flex min-h-10 w-full flex-wrap items-center gap-2 rounded-md border border-border bg-card px-2.5 py-2",
          "focus-within:ring-2 focus-within:ring-ring",
        )}
      >
        {value.map((tag) => (
          <span
            key={keyOf(tag)}
            className={cn(
              "inline-flex shrink-0 items-center gap-1 font-medium",
              tagChipClass,
            )}
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="inline-flex size-3.5 shrink-0 items-center justify-center rounded-sm hover:bg-black/10 dark:hover:bg-white/15"
              aria-label={`Odebrat ${tag}`}
            >
              <X className="size-2.5" strokeWidth={2.5} />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitFromInput();
            }
            if (e.key === "Backspace" && !draft && value.length > 0) {
              removeTag(value[value.length - 1]!);
            }
          }}
          placeholder={value.length ? placeholder : "Vyber níže nebo hledej…"}
          className="min-w-32 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
          autoComplete="off"
        />
      </div>

      {filtered.length > 0 || canCreate ? (
        <div className="flex flex-wrap gap-2">
          {filtered.map((name) => (
            <button
              key={keyOf(name)}
              type="button"
              onClick={() => addTag(name)}
              className={cn(
                "shrink-0 font-medium transition hover:bg-muted/80",
                tagChipClass,
              )}
            >
              {name}
            </button>
          ))}
          {canCreate ? (
            <button
              type="button"
              onClick={() => addTag(draftLabel)}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 font-medium transition",
                "border border-dashed border-border bg-card px-2 py-0.5 text-xs text-foreground",
                "rounded-md hover:bg-muted/80",
              )}
            >
              <Plus className="size-3" />
              Vytvořit „{draftLabel}“
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
