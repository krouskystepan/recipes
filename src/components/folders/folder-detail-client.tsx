"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FolderEditor } from "@/components/folders/folder-editor";
import { FolderGlyph } from "@/components/folders/folder-icon";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import type { FolderRecipeItem, FolderSummary } from "@/lib/folder-types";
import { formatRecipeCount, tagChipClass } from "@/lib/utils";

type RecipeOption = { id: string; title: string };

export function FolderDetailClient({
  folder: initialFolder,
  recipes: initialRecipes,
  allRecipes,
  canManage = false,
  canDelete = false,
}: {
  folder: FolderSummary;
  recipes: FolderRecipeItem[];
  allRecipes: RecipeOption[];
  canManage?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [folder, setFolder] = useState(initialFolder);
  const [recipes, setRecipes] = useState(initialRecipes);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [addId, setAddId] = useState("");

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("cs");
    if (!needle) return recipes;
    return recipes.filter((recipe) => {
      if (recipe.title.toLocaleLowerCase("cs").includes(needle)) return true;
      return recipe.ingredientNames.some((name) =>
        name.toLocaleLowerCase("cs").includes(needle),
      );
    });
  }, [recipes, query]);

  const inFolder = useMemo(
    () => new Set(recipes.map((recipe) => recipe.id)),
    [recipes],
  );
  const addOptions = allRecipes
    .filter((recipe) => !inFolder.has(recipe.id))
    .map((recipe) => ({ value: recipe.id, label: recipe.title }));

  async function saveFolder(data: { name: string; icon: string }) {
    const res = await fetch(`/api/folders/${folder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Uložení selhalo");
    setFolder(json.folder);
    setEditing(false);
    toast.success("Složka uložena.");
    router.refresh();
  }

  async function removeFolder() {
    if (
      !window.confirm(
        `Smazat složku „${folder.name}“? Recepty zůstanou v knize.`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/folders/${folder.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Smazání selhalo");
      return;
    }
    toast.success("Složka smazána.");
    router.push("/slozky");
    router.refresh();
  }

  async function addRecipe() {
    if (!addId) return;
    const res = await fetch(`/api/folders/${folder.id}/recipes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recipeId: addId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Přidání selhalo");
      return;
    }
    const detail = await fetch(`/api/folders/${folder.id}`);
    const data = await detail.json().catch(() => ({}));
    if (detail.ok) {
      setRecipes(data.recipes);
      setFolder(data.folder);
    }
    setAddId("");
    toast.success("Recept přidán do složky.");
    router.refresh();
  }

  async function removeRecipe(recipe: FolderRecipeItem) {
    const res = await fetch(
      `/api/folders/${folder.id}/recipes?recipeId=${encodeURIComponent(recipe.id)}`,
      { method: "DELETE" },
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Odebrání selhalo");
      return;
    }
    setRecipes((prev) => prev.filter((item) => item.id !== recipe.id));
    setFolder((prev) => ({ ...prev, count: Math.max(0, prev.count - 1) }));
    toast.success("Recept odebrán ze složky.");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FolderGlyph icon={folder.icon} className="size-6" />
          </span>
          <div>
            <p className="text-sm text-muted-foreground">
              <Link href="/slozky" className="hover:text-foreground">
                Složky
              </Link>
            </p>
            <h1 className="font-display text-3xl text-foreground">{folder.name}</h1>
            <p className="text-muted-foreground">{formatRecipeCount(folder.count)}</p>
          </div>
        </div>
        {canManage || canDelete ? (
          <div className="flex flex-wrap gap-2">
            {canManage ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditing((value) => !value)}
              >
                <Pencil className="size-4" />
                Upravit
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => void removeFolder()}
              >
                <Trash2 className="size-4" />
                Smazat
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {canManage && editing ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <FolderEditor
            initialName={folder.name}
            initialIcon={folder.icon}
            submitLabel="Uložit složku"
            onSubmit={saveFolder}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : null}

      <div className="relative">
        <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Hledat ve složce…"
        />
      </div>

      {canManage ? (
        addOptions.length > 0 ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <Select
                searchable
                value={addId}
                onChange={setAddId}
                options={addOptions}
                placeholder="Přidat recept do složky…"
                searchPlaceholder="Hledat recept…"
              />
            </div>
            <Button type="button" disabled={!addId} onClick={() => void addRecipe()}>
              <Plus className="size-4" />
              Přidat
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Všechny recepty už ve složce jsou.
          </p>
        )
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-muted-foreground">
            {recipes.length === 0
              ? canManage
                ? "Ve složce zatím nic není. Přidej recept výše."
                : "Ve složce zatím nic není."
              : "Ve složce nic neodpovídá hledání."}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card shadow-sm">
          {visible.map((recipe) => (
            <div key={recipe.id} className="flex items-center gap-3 p-4">
              <Link
                href={`/recepty/${recipe.id}`}
                className="flex min-w-0 flex-1 items-center gap-4 transition hover:opacity-90"
              >
                <RecipePhoto
                  title={recipe.title}
                  photoPath={recipe.photoPath}
                  className="h-14 w-14 shrink-0 rounded-lg"
                  initialsClassName="text-sm"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="flex min-w-0 items-center gap-1.5 font-medium">
                    <span className="truncate">{recipe.title}</span>
                    {recipe.isFavorite ? (
                      <Heart
                        aria-label="Oblíbené"
                        className="size-3.5 shrink-0 fill-favorite text-favorite"
                      />
                    ) : null}
                  </h3>
                  {recipe.tags.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {recipe.tags.map((tag) => (
                        <span key={tag.slug} className={tagChipClass}>
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </Link>
              {canManage ? (
                <button
                  type="button"
                  aria-label={`Odebrat ${recipe.title} ze složky`}
                  onClick={() => void removeRecipe(recipe)}
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="size-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
