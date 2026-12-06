"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { cn, tagChipClass } from "@/lib/utils";

function normalize(name: string) {
  return name.trim();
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
  placeholder = "Napiš nový a Enter…",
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

  const suggestions = catalog.filter((name) => !selectedKeys.has(keyOf(name)));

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
              "inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium",
              tagChipClass,
            )}
          >
            {tag}
            <button
              type="button"
              onClick={() => removeTag(tag)}
              className="inline-flex size-4 shrink-0 items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/15"
              aria-label={`Odebrat ${tag}`}
            >
              <X className="size-3" strokeWidth={2.5} />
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
              addTag(draft.replace(/,/g, ""));
            }
            if (e.key === "Backspace" && !draft && value.length > 0) {
              removeTag(value[value.length - 1]!);
            }
          }}
          placeholder={value.length ? placeholder : "Vyber níže nebo napiš nový…"}
          className="min-w-32 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
          autoComplete="off"
        />
      </div>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {suggestions.map((name) => (
            <button
              key={keyOf(name)}
              type="button"
              onClick={() => addTag(name)}
              className={cn(
                "shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium transition hover:bg-muted/80",
                tagChipClass,
              )}
            >
              {name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
