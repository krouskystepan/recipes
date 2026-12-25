"use client";

import { cn, tagChipClass } from "@/lib/utils";

function keyOf(name: string) {
  return name.trim().toLocaleLowerCase("cs");
}

export function TagPicker({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string[];
  onChange: (tags: string[]) => void;
}) {
  const selected = new Set(value.map(keyOf).filter(Boolean));
  const catalog = [...new Set(options.map((name) => name.trim()).filter(Boolean))].sort(
    (a, b) => a.localeCompare(b, "cs", { sensitivity: "base" }),
  );

  function toggle(name: string) {
    const key = keyOf(name);
    if (selected.has(key)) {
      onChange(value.filter((tag) => keyOf(tag) !== key));
      return;
    }
    onChange([...value, name]);
  }

  if (catalog.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Zatím nejsou žádné obecné štítky. Přidá je jen admin.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {catalog.map((name) => {
        const active = selected.has(keyOf(name));
        return (
          <button
            key={keyOf(name)}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(name)}
            className={cn(
              "cursor-pointer font-medium transition select-none",
              active
                ? "rounded-md border border-primary bg-primary px-2 py-0.5 text-xs text-primary-foreground"
                : tagChipClass,
            )}
          >
            {name}
          </button>
        );
      })}
    </div>
  );
}
