"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRecipeCount, normalizeTagName, tagChipClass } from "@/lib/utils";
import { cn } from "@/lib/utils";

export type CatalogTag = {
  id: string;
  name: string;
  slug: string;
  count: number;
};

export function TagsCatalog({ initial }: { initial: CatalogTag[] }) {
  const router = useRouter();
  const [tags, setTags] = useState(initial);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("cs");
    const list = needle
      ? tags.filter((tag) => tag.name.includes(needle) || tag.slug.includes(needle))
      : tags;
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, "cs", { sensitivity: "base" }),
    );
  }, [tags, query]);

  async function createTag(e: React.FormEvent) {
    e.preventDefault();
    const name = normalizeTagName(newName);
    if (!name) {
      toast.error("Zadej název štítku.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Vytvoření selhalo");
      setTags((prev) => [...prev, data.tag]);
      setNewName("");
      toast.success("Štítek přidán.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
    } finally {
      setBusy(false);
    }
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
      if (!res.ok) throw new Error(data.error || "Přejmenování selhalo");
      setTags((prev) =>
        prev.map((tag) =>
          tag.id === id
            ? { ...tag, name: data.tag.name, slug: data.tag.slug }
            : tag,
        ),
      );
      setEditingId(null);
      toast.success("Štítek přejmenován.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
    } finally {
      setBusy(false);
    }
  }

  async function removeTag(tag: CatalogTag) {
    if (
      !window.confirm(
        tag.count > 0
          ? `Smazat štítek „${tag.name}“? Odebere se z ${formatRecipeCount(tag.count)}.`
          : `Smazat štítek „${tag.name}“?`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/tags/${tag.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Smazání selhalo");
      setTags((prev) => prev.filter((item) => item.id !== tag.id));
      toast.success("Štítek smazán.");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void createTag(e)}
        className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:flex-row"
      >
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nový obecný štítek…"
          maxLength={40}
          disabled={busy}
        />
        <Button type="submit" disabled={busy} className="sm:w-auto">
          <Plus className="size-4" />
          Přidat štítek
        </Button>
      </form>

      <div className="relative max-w-sm">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hledat štítek…"
        />
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {tags.length === 0
            ? "Zatím žádné štítky. Přidej první obecný štítek."
            : "Žádný štítek neodpovídá hledání."}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
          {visible.map((tag) => {
            const editing = editingId === tag.id;
            return (
              <li
                key={tag.id}
                className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  {editing ? (
                    <Input
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          void saveRename(tag.id);
                        }
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="h-9"
                      autoFocus
                      disabled={busy}
                    />
                  ) : (
                    <>
                      <span className={cn("font-medium", tagChipClass)}>
                        {tag.name}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatRecipeCount(tag.count)}
                      </span>
                    </>
                  )}
                </div>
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
                        onClick={() => setEditingId(null)}
                      >
                        <X className="size-4" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        aria-label={`Přejmenovat ${tag.name}`}
                        onClick={() => {
                          setEditingId(tag.id);
                          setDraftName(tag.name);
                        }}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={busy}
                        aria-label={`Smazat ${tag.name}`}
                        onClick={() => void removeTag(tag)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
