"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FolderGlyph } from "@/components/folders/folder-icon";
import {
  DEFAULT_FOLDER_ICON,
  FOLDER_ICONS,
  type FolderIconName,
} from "@/lib/folder-icons";
import { cn } from "@/lib/utils";

type Props = {
  initialName?: string;
  initialIcon?: string;
  submitLabel: string;
  onSubmit: (data: { name: string; icon: FolderIconName }) => Promise<void>;
  onCancel?: () => void;
};

export function FolderEditor({
  initialName = "",
  initialIcon = DEFAULT_FOLDER_ICON,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const [name, setName] = useState(initialName);
  const [icon, setIcon] = useState<FolderIconName>(
    (FOLDER_ICONS as readonly string[]).includes(initialIcon)
      ? (initialIcon as FolderIconName)
      : DEFAULT_FOLDER_ICON,
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      toast.error("Zadej název složky.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({ name: trimmed, icon });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Uložení selhalo");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="folder-name">Název složky</Label>
        <Input
          id="folder-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="např. Vánoce, Rychlovky…"
          maxLength={40}
          autoFocus
        />
      </div>

      <div className="space-y-2">
        <Label>Ikona</Label>
        <div className="flex flex-wrap gap-1.5">
          {FOLDER_ICONS.map((item) => {
            const active = icon === item;
            return (
              <button
                key={item}
                type="button"
                aria-label={item}
                aria-pressed={active}
                onClick={() => setIcon(item)}
                className={cn(
                  "inline-flex size-9 shrink-0 items-center justify-center rounded-md border transition",
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <FolderGlyph icon={item} className="size-4" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Ukládám…" : submitLabel}
        </Button>
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Zrušit
          </Button>
        ) : null}
      </div>
    </form>
  );
}
