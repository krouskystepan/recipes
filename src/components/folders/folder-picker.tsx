"use client";

import { FolderGlyph } from "@/components/folders/folder-icon";
import { cn } from "@/lib/utils";

export type FolderOption = {
  id: string;
  name: string;
  icon: string;
};

export function FolderPicker({
  folders,
  value,
  onChange,
}: {
  folders: FolderOption[];
  value: string[];
  onChange: (ids: string[]) => void;
}) {
  const selected = new Set(value);

  function toggle(id: string) {
    if (selected.has(id)) {
      onChange(value.filter((item) => item !== id));
      return;
    }
    onChange([...value, id]);
  }

  if (folders.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Zatím tu nejsou složky. Vytvoříš je v sekci Složky.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {folders.map((folder) => {
        const active = selected.has(folder.id);
        return (
          <button
            key={folder.id}
            type="button"
            aria-pressed={active}
            onClick={() => toggle(folder.id)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition",
              active
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-muted text-foreground hover:bg-muted/80",
            )}
          >
            <FolderGlyph icon={folder.icon} className="size-3.5" />
            {folder.name}
          </button>
        );
      })}
    </div>
  );
}
