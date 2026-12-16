"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Merge, Pencil, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn, formatRecipeCount, normalizeTagName, tagChipClass } from "@/lib/utils";

export type TagRow = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

type Props = {
  initial: TagRow[];
};

export function TagsManager({ initial }: Props) {
  const router = useRouter();
  const [tags, setTags] = useState(initial);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState<string>("");
  const [busy, setBusy] = useState(false);

  const selectedTags = useMemo(
    () => tags.filter((t) => selected.has(t.id)),
    [tags, selected],
  );

  const canMerge = selectedTags.length >= 2;

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function startEdit(tag: TagRow) {
    setEditingId(tag.id);
    setDraftName(tag.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftName("");
  }

  async function saveRename(id: string) {
    const name = normalizeTagName(draftName);
    if (!name) {
      toast.error("Název štítku nesmí být prázdný.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/tags/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Přejmenování selhalo");
      }
      setTags((prev) =>
        prev
          .map((t) =>
            t.id === id
              ? { ...t, name: data.tag.name, slug: data.tag.slug }
              : t,
          )
          .sort(
            (a, b) =>
              b.count - a.count || a.name.localeCompare(b.name, "cs"),
          ),
      );
      cancelEdit();
      toast.success("Štítek přejmenován.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
    } finally {
      setBusy(false);
    }
  }

  async function runMerge() {
    if (!canMerge) return;
    const targetId =
      mergeTargetId && selected.has(mergeTargetId)
        ? mergeTargetId
        : selectedTags[0]!.id;
    const sourceIds = selectedTags
      .map((t) => t.id)
      .filter((id) => id !== targetId);

    setBusy(true);
    try {
      const res = await fetch("/api/tags/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetId, sourceIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Sloučení selhalo");
      }

      const kept = data.tag as TagRow;
      const removed = new Set(sourceIds);
      setTags((prev) =>
        prev
          .filter((t) => !removed.has(t.id))
          .map((t) => (t.id === kept.id ? { ...t, ...kept } : t))
          .sort(
            (a, b) =>
              b.count - a.count || a.name.localeCompare(b.name, "cs"),
          ),
      );
      setSelected(new Set());
      setMergeTargetId("");
      toast.success(`Sloučeno do „${kept.name}“.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
    } finally {
      setBusy(false);
    }
  }

  if (tags.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Zatím žádné štítky — objeví se, až je přidáš k receptům.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {canMerge ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <p className="text-sm text-foreground">
              Vybráno {selectedTags.length} — sloučit do:
            </p>
            <Select
              value={
                mergeTargetId && selected.has(mergeTargetId)
                  ? mergeTargetId
                  : selectedTags[0]!.id
              }
              onChange={setMergeTargetId}
              options={selectedTags.map((t) => ({
                value: t.id,
                label: `${t.name} (${formatRecipeCount(t.count)})`,
              }))}
            />
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => {
                setSelected(new Set());
                setMergeTargetId("");
              }}
            >
              Zrušit výběr
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={runMerge}
            >
              <Merge className="size-4" />
              Sloučit
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Zaškrtni aspoň dva štítky, které chceš sloučit do jednoho.
        </p>
      )}

      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {tags.map((tag) => {
          const checked = selected.has(tag.id);
          const editing = editingId === tag.id;

          return (
            <li
              key={tag.id}
              className={cn(
                "flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:gap-3",
                checked && "bg-primary/5",
              )}
            >
              <label className="flex min-w-0 flex-1 items-center gap-3">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleSelected(tag.id)}
                  disabled={busy || editing}
                  className="size-4 accent-primary"
                  aria-label={`Vybrat ${tag.name}`}
                />
                {editing ? (
                  <Input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void saveRename(tag.id);
                      }
                      if (e.key === "Escape") cancelEdit();
                    }}
                    className="h-9"
                    autoFocus
                    disabled={busy}
                  />
                ) : (
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className={cn("font-medium", tagChipClass)}>
                      {tag.name}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatRecipeCount(tag.count)}
                    </span>
                  </span>
                )}
              </label>

              <div className="flex shrink-0 gap-1 self-end sm:self-auto">
                {editing ? (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label="Uložit"
                      onClick={() => void saveRename(tag.id)}
                    >
                      <Check className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label="Zrušit"
                      onClick={cancelEdit}
                    >
                      <X className="size-4" />
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={busy}
                    aria-label={`Přejmenovat ${tag.name}`}
                    onClick={() => startEdit(tag)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
