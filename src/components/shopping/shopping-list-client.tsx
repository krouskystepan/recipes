"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Plus, ShoppingCart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  addRecipeToList,
  clearShoppingList,
  formatShoppingItem,
  removeSource,
  setSourceMultiplier,
  stateToPersisted,
  toggleShoppingItem,
  type ShoppingListState,
  type ShoppingRecipe,
} from "@/lib/shopping-list";

type RecipeOption = ShoppingRecipe & {
  basePortions: number;
  portionLabel: string;
};

export function ShoppingListClient({
  recipes,
  initial,
}: {
  recipes: RecipeOption[];
  initial: ShoppingListState;
}) {
  const [state, setState] = useState<ShoppingListState>(initial);
  const [selectedId, setSelectedId] = useState<string>("");
  const [multiplier, setMultiplier] = useState(1);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [editMultiplier, setEditMultiplier] = useState("1");
  const [saving, setSaving] = useState(false);
  const skipSave = useRef(true);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const catalog = useMemo(
    () =>
      recipes.map((r) => ({
        id: r.id,
        title: r.title,
        ingredients: r.ingredients,
      })),
    [recipes],
  );

  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaving(true);
      void fetch("/api/shopping-list", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(stateToPersisted(state)),
      })
        .then(async (res) => {
          if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            toast.error(data.error || "Uložení nákupu selhalo");
          }
        })
        .catch(() => toast.error("Uložení nákupu selhalo"))
        .finally(() => setSaving(false));
    }, 300);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [state]);

  const recipeOptions = useMemo(
    () => recipes.map((r) => ({ value: r.id, label: r.title })),
    [recipes],
  );

  const selected = recipes.find((r) => r.id === selectedId) ?? null;

  useEffect(() => {
    if (selectedId) setMultiplier(1);
  }, [selectedId]);

  function addSelected() {
    if (!selected) {
      toast.error("Vyber recept.");
      return;
    }
    if (!selected.ingredients.length) {
      toast.error("Tento recept nemá suroviny.");
      return;
    }
    if (!(multiplier > 0)) {
      toast.error("Násobek musí být kladný.");
      return;
    }
    setState((prev) =>
      addRecipeToList(
        prev,
        {
          id: selected.id,
          title: selected.title,
          ingredients: selected.ingredients,
        },
        multiplier,
        catalog,
      ),
    );
    toast.success(`Přidáno: ${selected.title}`);
  }

  function startEditSource(recipeId: string, current: number) {
    setEditingSourceId(recipeId);
    setEditMultiplier(String(current));
  }

  function commitEditSource(recipeId: string) {
    const next = Number(String(editMultiplier).replace(",", "."));
    if (!(next > 0)) {
      toast.error("Násobek musí být kladný.");
      return;
    }
    setState((prev) => setSourceMultiplier(prev, recipeId, next, catalog));
    setEditingSourceId(null);
  }

  const unchecked = state.items.filter((i) => !i.checked);
  const checked = state.items.filter((i) => i.checked);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl text-foreground">Nákupní seznam</h1>
        <p className="mt-1 text-muted-foreground">
          Přidej recepty (s porcemi), suroviny se sloučí. Ukládá se k tvému účtu
          {saving ? "…" : "."}
        </p>
      </div>

      <section className="space-y-3 rounded-xl border border-border bg-card p-4">
        <h2 className="font-display text-lg text-foreground">Přidat z receptu</h2>
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm text-muted-foreground" htmlFor="shop-recipe">
              Recept
            </label>
            <Select
              id="shop-recipe"
              value={selectedId}
              onChange={setSelectedId}
              options={recipeOptions}
              placeholder="— vyber —"
              searchable
              searchPlaceholder="Hledat nebo vyber recept…"
              emptyText="Žádný recept."
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm text-muted-foreground" htmlFor="shop-mult">
              Násobek
            </label>
            <Input
              id="shop-mult"
              type="number"
              min={0.25}
              step={0.25}
              value={multiplier}
              onChange={(e) => setMultiplier(Number(e.target.value) || 0)}
              className="w-28"
            />
          </div>
          <Button type="button" onClick={addSelected} disabled={!selectedId}>
            <Plus className="size-4" />
            Přidat
          </Button>
        </div>
        {selected && (
          <p className="text-xs text-muted-foreground">
            Základ: {selected.basePortions} {selected.portionLabel} · při 1× se
            přidají suroviny jak v receptu
          </p>
        )}
        {state.sources.length > 0 && (
          <ul className="space-y-2 pt-1">
            {state.sources.map((s) => {
              const editing = editingSourceId === s.recipeId;
              return (
                <li
                  key={s.recipeId}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-muted/30 px-2.5 py-2"
                >
                  <Link
                    href={`/recepty/${s.recipeId}`}
                    className="min-w-0 flex-1 truncate text-sm font-medium text-foreground hover:text-primary"
                  >
                    {s.title}
                  </Link>
                  {editing ? (
                    <div className="flex items-center gap-1.5">
                      <Input
                        type="number"
                        min={0.25}
                        step={0.25}
                        value={editMultiplier}
                        onChange={(e) => setEditMultiplier(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitEditSource(s.recipeId);
                          if (e.key === "Escape") setEditingSourceId(null);
                        }}
                        className="h-8 w-20"
                        aria-label={`Násobek pro ${s.title}`}
                        autoFocus
                      />
                      <span className="text-xs text-muted-foreground">×</span>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => commitEditSource(s.recipeId)}
                      >
                        OK
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingSourceId(null)}
                      >
                        Zrušit
                      </Button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => startEditSource(s.recipeId, s.multiplier)}
                      className="rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:text-foreground"
                      title="Upravit násobek"
                    >
                      ×{s.multiplier}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => removeSource(prev, s.recipeId, catalog))
                    }
                    className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={`Odebrat ${s.title} ze seznamu`}
                  >
                    <X className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg text-foreground">
            Seznam
            {state.items.length > 0 && (
              <span className="ml-2 text-sm font-sans font-normal text-muted-foreground">
                {unchecked.length} zbývá
              </span>
            )}
          </h2>
          {state.items.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                if (window.confirm("Vymazat celý nákupní seznam?")) {
                  setState(clearShoppingList());
                }
              }}
            >
              <Trash2 className="size-3.5" />
              Vymazat vše
            </Button>
          )}
        </div>

        {state.items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center text-muted-foreground">
            <ShoppingCart className="size-8 opacity-40" />
            <p>Seznam je prázdný — přidej recept výše.</p>
          </div>
        ) : (
          <ul className="overflow-hidden rounded-xl border border-border bg-card">
            {[...unchecked, ...checked].map((item, index, list) => (
              <li
                key={item.id}
                className={cn(
                  "flex items-start gap-3 px-4 py-3",
                  index < list.length - 1 && "border-b border-border",
                  item.checked && "bg-muted/30",
                )}
              >
                <button
                  type="button"
                  onClick={() => setState((prev) => toggleShoppingItem(prev, item.id))}
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition",
                    item.checked
                      ? "border-accent-herb bg-accent-herb text-white"
                      : "border-border hover:border-primary/50",
                  )}
                  aria-label={item.checked ? "Zrušit odškrtnutí" : "Označit jako koupené"}
                >
                  {item.checked ? <Check className="size-3" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "font-medium",
                      item.checked && "text-muted-foreground line-through",
                    )}
                  >
                    {formatShoppingItem(item)}
                  </p>
                  {item.from.length > 0 && (
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {item.from.join(" · ")}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
