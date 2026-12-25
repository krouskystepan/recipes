"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Pencil, Printer } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PortionControls } from "@/components/recipes/portion-controls";
import { FavoriteButton } from "@/components/recipes/favorite-button";
import { RecipeFolders } from "@/components/folders/recipe-folders";
import { DeleteRecipeButton } from "@/components/recipes/delete-recipe-button";
import { RecipePhoto } from "@/components/recipes/recipe-photo";
import { downloadFromApi } from "@/lib/download";
import { cacheRecipeDetail, getCachedRecipe } from "@/lib/offline-db";
import type { RecipeDetailData } from "@/lib/recipe-types";
import { formatCzechDate, tagChipClass } from "@/lib/utils";

type Props = {
  id: string;
  initialRecipe: RecipeDetailData | null;
  initialFavorite?: boolean;
  isAdmin?: boolean;
  canDelete?: boolean;
  isLoggedIn?: boolean;
  /** When true, hide network-only actions (favorite, edit, delete, export). */
  offlineMode?: boolean;
};

export function RecipeDetail({
  id,
  initialRecipe,
  initialFavorite = false,
  isAdmin = false,
  canDelete = false,
  isLoggedIn = false,
  offlineMode = false,
}: Props) {
  const [recipe, setRecipe] = useState<RecipeDetailData | null>(initialRecipe);
  const [loading, setLoading] = useState(!initialRecipe);
  const [fromCache, setFromCache] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    function sync() {
      setOffline(!navigator.onLine);
    }
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (initialRecipe) {
        setRecipe(initialRecipe);
        setLoading(false);
        cacheRecipeDetail(initialRecipe).catch(() => {});
        return;
      }

      setLoading(true);
      const cached = await getCachedRecipe(id);
      if (cancelled) return;

      if (cached) {
        setRecipe({
          id: cached.id,
          title: cached.title,
          photoPath: cached.photoPath,
          basePortions: cached.basePortions,
          portionLabel: cached.portionLabel,
          notes: cached.notes,
          ingredients: cached.ingredients,
          steps: cached.steps,
          tags: cached.tags,
          createdBy: cached.createdBy,
          updatedBy: cached.updatedBy,
          createdAt: cached.createdAt,
          updatedAt: cached.updatedAt,
        });
        setFromCache(true);
        setLoading(false);
        return;
      }

      if (navigator.onLine) {
        try {
          const res = await fetch(`/api/recipes/${id}`);
          if (res.ok) {
            const json = await res.json();
            const data: RecipeDetailData = {
              id: json.id,
              title: json.title,
              photoPath: json.photoPath,
              basePortions: json.basePortions,
              portionLabel: json.portionLabel,
              notes: json.notes ?? "",
              ingredients: json.ingredients,
              steps: json.steps,
              tags: (json.tags ?? []).map(
                (t: { tag?: { name: string; slug: string; id?: string }; name?: string; slug?: string; id?: string }) =>
                  t.tag ?? t,
              ),
              createdBy: json.createdBy,
              updatedBy: json.updatedBy,
              createdAt:
                typeof json.createdAt === "string"
                  ? json.createdAt
                  : new Date(json.createdAt).toISOString(),
              updatedAt:
                typeof json.updatedAt === "string"
                  ? json.updatedAt
                  : new Date(json.updatedAt).toISOString(),
            };
            if (!cancelled) {
              setRecipe(data);
              cacheRecipeDetail(data).catch(() => {});
            }
          }
        } catch {
          // ignore
        }
      }

      if (!cancelled) setLoading(false);
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id, initialRecipe]);

  if (loading) {
    return (
      <p className="text-muted-foreground">Načítám recept…</p>
    );
  }

  if (!recipe) {
    return (
      <div className="space-y-3">
        <h1 className="font-display text-2xl">Recept nenalezen</h1>
        <p className="text-muted-foreground">
          {offline || offlineMode
            ? "Tento recept není uložený offline. Otevři ho jednou online."
            : "Recept neexistuje nebo byl smazán."}
        </p>
        <Button asChild variant="outline">
          <Link href="/">Zpět na seznam</Link>
        </Button>
      </div>
    );
  }

  const tags = recipe.tags;
  const readOnly = offlineMode || offline || (fromCache && !initialRecipe);

  return (
    <article className="recipe-print space-y-6">
      {!offline && !offlineMode && fromCache && (
        <p className="no-print rounded-md border border-accent-citrus/30 bg-accent-citrus/10 px-3 py-2 text-sm text-accent-citrus">
          Zobrazeno z offline paměti.
        </p>
      )}

      {recipe.photoPath ? (
        <div className="no-print -mx-4 overflow-hidden sm:mx-0 sm:rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/uploads/${recipe.photoPath}`}
            alt={recipe.title}
            className="max-h-105 w-full object-cover"
          />
        </div>
      ) : (
        <RecipePhoto
          title={recipe.title}
          photoPath={null}
          className="no-print -mx-4 h-48 sm:mx-0 sm:h-64 sm:rounded-2xl"
          initialsClassName="text-5xl sm:text-6xl"
        />
      )}

      <div className="recipe-print-meta space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
          <h1 className="font-display text-3xl leading-tight text-foreground sm:text-4xl">
            {recipe.title}
          </h1>
          <div className="no-print flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="h-4 w-4" />
              Tisk
            </Button>
            {!readOnly && isLoggedIn && (
              <>
                <FavoriteButton recipeId={recipe.id} initial={initialFavorite} />
                {isAdmin && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      void downloadFromApi(
                        `/api/export/${recipe.id}`,
                        `recept-${recipe.id}.zip`,
                      ).catch(() => {
                        toast.error("Export se nepodařilo stáhnout.");
                      });
                    }}
                  >
                    <Download className="h-4 w-4" /> ZIP
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <Link href={`/recepty/${recipe.id}/upravit`}>
                    <Pencil className="h-4 w-4" /> Upravit
                  </Link>
                </Button>
                {canDelete && <DeleteRecipeButton recipeId={recipe.id} />}
              </>
            )}
            {!readOnly && !isLoggedIn && (
              <Button asChild variant="outline" size="sm">
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(`/recepty/${recipe.id}`)}`}
                >
                  Přihlásit se
                </Link>
              </Button>
            )}
          </div>
        </div>
        {tags.length > 0 && (
          <div className="recipe-print-tags flex flex-wrap gap-1">
            {tags.map((t) => (
              <Badge key={t.slug} className={tagChipClass}>
                {t.name}
              </Badge>
            ))}
          </div>
        )}
        {!readOnly && isLoggedIn ? <RecipeFolders recipeId={recipe.id} /> : null}
      </div>

      <div className="recipe-print-body space-y-6">
        <section>
          <h2 className="mb-3 font-display text-xl">Suroviny</h2>
          <PortionControls
            basePortions={recipe.basePortions}
            portionLabel={recipe.portionLabel}
            ingredients={recipe.ingredients}
          />
        </section>

        {recipe.steps.length > 0 && (
          <section>
            <h2 className="mb-3 font-display text-xl">Postup</h2>
            <ol className="space-y-3">
              {recipe.steps.map((step, i) => (
                <li key={step.id} className="flex gap-3 break-inside-avoid">
                  <span className="inline-grid size-7 shrink-0 place-items-center rounded-full bg-primary text-sm leading-none text-primary-foreground print:border print:border-foreground print:bg-transparent print:text-foreground">
                    {i + 1}
                  </span>
                  <p className="pt-0.5 leading-relaxed">{step.text}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {recipe.notes?.trim() ? (
        <section className="recipe-print-notes rounded-xl border border-border bg-card p-4 print:border-foreground/30">
          <h2 className="font-display text-lg">Poznámky</h2>
          <p className="mt-2 whitespace-pre-wrap text-muted-foreground print:text-foreground">
            {recipe.notes}
          </p>
        </section>
      ) : null}

      <footer className="recipe-print-footer border-t border-border pt-4 text-sm text-muted-foreground">
        Přidal: {recipe.createdBy.name}, {formatCzechDate(recipe.createdAt)}
        {" · "}
        Upravil: {recipe.updatedBy.name}, {formatCzechDate(recipe.updatedAt)}
      </footer>
    </article>
  );
}
