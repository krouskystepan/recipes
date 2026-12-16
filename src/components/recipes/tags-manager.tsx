"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Merge,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  cn,
  formatRecipeCount,
  normalizeTagName,
  tagChipClass,
} from "@/lib/utils";

export type TagRecipeRef = { id: string; title: string };

export type TagRow = {
  id: string;
  name: string;
  slug: string;
  count: number;
  recipes: TagRecipeRef[];
};

type Props = {
  initial: TagRow[];
  allRecipes: TagRecipeRef[];
};

function recipeKey(recipes: TagRecipeRef[]) {
  return recipes
    .map((r) => r.id)
    .sort()
    .join(",");
}

function sortTags(list: TagRow[]) {
  return [...list].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name, "cs"),
  );
}

function withCounts(list: TagRow[]) {
  return list.map((t) => ({ ...t, count: t.recipes.length }));
}

function cloneTags(list: TagRow[]): TagRow[] {
  return list.map((t) => ({
    ...t,
    recipes: t.recipes.map((r) => ({ ...r })),
  }));
}

export function TagsManager({ initial, allRecipes }: Props) {
  const router = useRouter();
  const [baseline, setBaseline] = useState(() => cloneTags(initial));
  const [tags, setTags] = useState(() => cloneTags(initial));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [addRecipeFor, setAddRecipeFor] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setBaseline(cloneTags(initial));
    setTags(cloneTags(initial));
  }, [initial]);

  const recipeById = useMemo(() => {
    const map = new Map(allRecipes.map((r) => [r.id, r]));
    return map;
  }, [allRecipes]);

  const dirtyTagIds = useMemo(() => {
    const base = new Map(baseline.map((t) => [t.id, t]));
    const dirty = new Set<string>();
    for (const tag of tags) {
      const original = base.get(tag.id);
      if (!original || recipeKey(original.recipes) !== recipeKey(tag.recipes)) {
        dirty.add(tag.id);
      }
    }
    for (const tag of baseline) {
      if (!tags.some((t) => t.id === tag.id)) dirty.add(tag.id);
    }
    return dirty;
  }, [baseline, tags]);

  const dirty = dirtyTagIds.size > 0;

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

  function toggleExpanded(id: string) {
    setExpandedId((prev) => (prev === id ? null : id));
  }

  function startEdit(tag: TagRow) {
    setEditingId(tag.id);
    setDraftName(tag.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftName("");
  }

  function detachRecipeLocal(tagId: string, recipeId: string) {
    setTags((prev) =>
      sortTags(
        withCounts(
          prev.map((t) =>
            t.id !== tagId
              ? t
              : {
                  ...t,
                  recipes: t.recipes.filter((r) => r.id !== recipeId),
                },
          ),
        ),
      ),
    );
  }

  function attachRecipeLocal(tagId: string, recipeId: string) {
    const recipe = recipeById.get(recipeId);
    if (!recipe) return;
    setTags((prev) =>
      sortTags(
        withCounts(
          prev.map((t) => {
            if (t.id !== tagId) return t;
            if (t.recipes.some((r) => r.id === recipeId)) return t;
            return {
              ...t,
              recipes: [...t.recipes, recipe].sort((a, b) =>
                a.title.localeCompare(b.title, "cs"),
              ),
            };
          }),
        ),
      ),
    );
    setAddRecipeFor((prev) => ({ ...prev, [tagId]: "" }));
  }

  function discardMembershipChanges() {
    setTags(baseline);
    setAddRecipeFor({});
  }

  async function saveMembershipChanges() {
    if (!dirty) return;

    const base = new Map(baseline.map((t) => [t.id, t]));
    const updates: { tagId: string; recipeIds: string[] }[] = [];

    for (const tag of tags) {
      const original = base.get(tag.id);
      if (!original || recipeKey(original.recipes) !== recipeKey(tag.recipes)) {
        updates.push({
          tagId: tag.id,
          recipeIds: tag.recipes.map((r) => r.id),
        });
      }
    }
    for (const tag of baseline) {
      if (!tags.some((t) => t.id === tag.id)) {
        updates.push({ tagId: tag.id, recipeIds: [] });
      }
    }

    setBusy(true);
    try {
      const res = await fetch("/api/tags/assignments", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Uložení selhalo");
      }
      toast.success("Změny štítků uloženy.");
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
      if (!res.ok) {
        throw new Error(data.error || "Přejmenování selhalo");
      }
      const patch = (list: TagRow[]) =>
        sortTags(
          list.map((t) =>
            t.id === id
              ? { ...t, name: data.tag.name, slug: data.tag.slug }
              : t,
          ),
        );
      setTags((prev) => patch(prev));
      setBaseline((prev) => patch(prev));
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
    if (dirty) {
      toast.error("Nejdřív ulož nebo zruš změny u receptů.");
      return;
    }
    const tagIds = selectedTags.map((t) => t.id);

    setBusy(true);
    try {
      const res = await fetch("/api/tags/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tagIds }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "Sloučení selhalo");
      }

      toast.success(`Sloučeno: „${data.tag.name}“.`);
      setSelected(new Set());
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
      <div
        className={cn(
          "sticky top-0 z-10 flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between",
          dirty
            ? "border-primary/40 bg-card shadow-sm"
            : "border-border bg-card",
        )}
      >
        <p className="text-sm text-muted-foreground">
          {dirty
            ? `Neuložené změny u ${dirtyTagIds.size} ${
                dirtyTagIds.size === 1 ? "štítku" : "štítků"
              }.`
            : "Přidej nebo odeber recepty u štítků, pak ulož."}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy || !dirty}
            onClick={discardMembershipChanges}
          >
            Zrušit
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busy || !dirty}
            onClick={() => void saveMembershipChanges()}
          >
            Uložit
          </Button>
        </div>
      </div>

      {canMerge ? (
        <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-foreground">
            Vybráno {selectedTags.length}:{" "}
            <span className="text-muted-foreground">
              {selectedTags.map((t) => t.name).join(" - ")}
            </span>
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setSelected(new Set())}
            >
              Zrušit výběr
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy || dirty}
              onClick={() => void runMerge()}
            >
              <Merge className="size-4" />
              Sloučit
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          Rozbal štítek pro recepty, nebo zaškrtni aspoň dva ke sloučení
          (jména se spojí přes „ - “).
        </p>
      )}

      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {tags.map((tag) => {
          const checked = selected.has(tag.id);
          const editing = editingId === tag.id;
          const isOpen = expandedId === tag.id;
          const isDirty = dirtyTagIds.has(tag.id);
          const taggedIds = new Set(tag.recipes.map((r) => r.id));
          const addOptions = allRecipes
            .filter((r) => !taggedIds.has(r.id))
            .map((r) => ({ value: r.id, label: r.title }));

          return (
            <li
              key={tag.id}
              className={cn(
                "px-3 py-3",
                checked && "bg-primary/5",
                isDirty && "bg-amber-500/5",
              )}
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                    aria-expanded={isOpen}
                    aria-label={
                      isOpen
                        ? `Skrýt recepty u ${tag.name}`
                        : `Zobrazit recepty u ${tag.name}`
                    }
                    onClick={() => toggleExpanded(tag.id)}
                  >
                    {isOpen ? (
                      <ChevronDown className="size-4" />
                    ) : (
                      <ChevronRight className="size-4" />
                    )}
                  </button>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleSelected(tag.id)}
                    disabled={busy || editing}
                    className="size-4 shrink-0 accent-primary"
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
                    <button
                      type="button"
                      className="flex min-w-0 flex-wrap items-center gap-2 text-left"
                      onClick={() => toggleExpanded(tag.id)}
                    >
                      <span className={cn("font-medium", tagChipClass)}>
                        {tag.name}
                      </span>
                      <span className="text-sm text-muted-foreground">
                        {formatRecipeCount(tag.count)}
                        {isDirty ? " · změněno" : ""}
                      </span>
                    </button>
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
              </div>

              {isOpen ? (
                <div className="relative z-10 mt-3 ml-8 space-y-1.5 rounded-lg border border-border/80 bg-muted/20 p-2.5">
                  {tag.recipes.length === 0 ? (
                    <p className="px-1 text-sm text-muted-foreground">
                      Žádné recepty.
                    </p>
                  ) : (
                    <ul className="space-y-0.5">
                      {tag.recipes.map((recipe) => (
                        <li
                          key={`${tag.id}:${recipe.id}`}
                          className="flex h-8 items-center gap-2 rounded-md px-1.5 text-sm hover:bg-muted/50"
                        >
                          <Link
                            href={`/recepty/${recipe.id}`}
                            className="min-w-0 flex-1 truncate text-foreground underline-offset-2 hover:underline"
                          >
                            {recipe.title}
                          </Link>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Odebrat „${tag.name}“ z ${recipe.title}`}
                            onClick={() =>
                              detachRecipeLocal(tag.id, recipe.id)
                            }
                            className={cn(
                              "inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition",
                              "hover:bg-destructive/15 hover:text-destructive",
                              "disabled:pointer-events-none disabled:opacity-50",
                            )}
                          >
                            <X className="size-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {addOptions.length > 0 ? (
                    <div className="flex items-center gap-2 pt-1">
                      <div className="min-w-0 flex-1">
                        <Select
                          searchable
                          value={addRecipeFor[tag.id] ?? ""}
                          onChange={(value) =>
                            setAddRecipeFor((prev) => ({
                              ...prev,
                              [tag.id]: value,
                            }))
                          }
                          options={addOptions}
                          placeholder="Přidat recept…"
                          disabled={busy}
                        />
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-10 shrink-0 px-3"
                        disabled={busy || !addRecipeFor[tag.id]}
                        onClick={() =>
                          attachRecipeLocal(
                            tag.id,
                            addRecipeFor[tag.id] ?? "",
                          )
                        }
                      >
                        <Plus className="size-4" />
                        Přidat
                      </Button>
                    </div>
                  ) : (
                    <p className="px-1 pt-1 text-xs text-muted-foreground">
                      Všechny recepty už mají tento štítek.
                    </p>
                  )}
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
