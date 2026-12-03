import { formatQuantity, resolveUnit } from "@/lib/units";

export type ShoppingIngredient = {
  amount: number | null;
  unit: string | null;
  name: string;
  scalable: boolean;
};

export type ShoppingRecipe = {
  id: string;
  title: string;
  ingredients: ShoppingIngredient[];
};

export type ShoppingSource = {
  recipeId: string;
  title: string;
  multiplier: number;
};

export type ShoppingListItem = {
  id: string;
  name: string;
  amount: number | null;
  unit: string | null;
  /** Display label kept from first occurrence (preserves casing). */
  label: string;
  checked: boolean;
  from: string[];
};

export type ShoppingListState = {
  items: ShoppingListItem[];
  sources: ShoppingSource[];
};

/** What we store on the user profile (DB JSON). */
export type ShoppingListPersisted = {
  sources: ShoppingSource[];
  checkedKeys: string[];
};

function normalizeName(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Stable unit identity — keeps hrnek/lžíce distinct from ml. */
function unitKey(unit: string | null | undefined): string {
  const def = resolveUnit(unit);
  if (def) return def.key;
  return unit?.trim().toLowerCase() || "";
}

export function mergeKey(name: string, unit: string | null): string {
  return `${normalizeName(name)}|${unitKey(unit)}`;
}

function roundAmount(amount: number | null): number | null {
  if (amount == null) return null;
  return Math.round(amount * 1000) / 1000;
}

function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyShoppingList(): ShoppingListState {
  return { items: [], sources: [] };
}

export function emptyPersisted(): ShoppingListPersisted {
  return { sources: [], checkedKeys: [] };
}

export function parsePersisted(raw: unknown): ShoppingListPersisted {
  if (!raw || typeof raw !== "object") return emptyPersisted();
  const data = raw as Partial<ShoppingListPersisted>;
  const sources = Array.isArray(data.sources)
    ? data.sources.filter(
        (s): s is ShoppingSource =>
          !!s &&
          typeof s === "object" &&
          typeof s.recipeId === "string" &&
          typeof s.title === "string" &&
          typeof s.multiplier === "number",
      )
    : [];
  const checkedKeys = Array.isArray(data.checkedKeys)
    ? data.checkedKeys.filter((k): k is string => typeof k === "string")
    : [];
  return { sources, checkedKeys };
}

export function stateToPersisted(state: ShoppingListState): ShoppingListPersisted {
  return {
    sources: state.sources,
    checkedKeys: state.items
      .filter((item) => item.checked)
      .map((item) => mergeKey(item.name, item.unit)),
  };
}

export function persistedToState(
  persisted: ShoppingListPersisted,
  recipes: ShoppingRecipe[],
): ShoppingListState {
  const checkedSet = new Set(persisted.checkedKeys);
  const items = rebuildShoppingItems(persisted.sources, recipes).map((item) => ({
    ...item,
    checked: checkedSet.has(mergeKey(item.name, item.unit)),
  }));
  return { sources: persisted.sources, items };
}

export function scaleIngredient(
  ing: ShoppingIngredient,
  multiplier: number,
): ShoppingIngredient {
  if (!ing.scalable || ing.amount == null) return { ...ing };
  return {
    ...ing,
    amount: roundAmount(ing.amount * multiplier),
  };
}

/** Rebuild merged items from sources; keeps checked state by ingredient key. */
export function rebuildShoppingItems(
  sources: ShoppingSource[],
  recipes: ShoppingRecipe[],
  previousItems: ShoppingListItem[] = [],
): ShoppingListItem[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const checked = new Map(
    previousItems.map((item) => [mergeKey(item.name, item.unit), item.checked]),
  );
  const prevIds = new Map(
    previousItems.map((item) => [mergeKey(item.name, item.unit), item.id]),
  );

  type Acc = {
    id: string;
    name: string;
    label: string;
    amount: number | null;
    unit: string | null;
    from: string[];
  };
  const merged = new Map<string, Acc>();

  for (const source of sources) {
    const recipe = byId.get(source.recipeId);
    if (!recipe) continue;
    for (const raw of recipe.ingredients) {
      const scaled = scaleIngredient(raw, source.multiplier);
      const key = mergeKey(scaled.name, scaled.unit);
      const existing = merged.get(key);
      if (existing) {
        let nextAmount: number | null = null;
        if (existing.amount != null && scaled.amount != null) {
          nextAmount = roundAmount(existing.amount + scaled.amount);
        } else if (existing.amount != null) {
          nextAmount = existing.amount;
        } else {
          nextAmount = scaled.amount;
        }
        if (!existing.from.includes(source.title)) {
          existing.from.push(source.title);
        }
        existing.amount = nextAmount;
        existing.unit = existing.unit ?? scaled.unit;
      } else {
        merged.set(key, {
          id: prevIds.get(key) ?? newId(),
          name: normalizeName(scaled.name),
          label: scaled.name.trim(),
          amount: scaled.amount,
          unit: scaled.unit,
          from: [source.title],
        });
      }
    }
  }

  return Array.from(merged.entries()).map(([key, acc]) => ({
    ...acc,
    checked: checked.get(key) ?? false,
  }));
}

export function addRecipeToList(
  state: ShoppingListState,
  recipe: ShoppingRecipe,
  multiplier: number,
  recipes: ShoppingRecipe[],
): ShoppingListState {
  const sources = [...state.sources];
  const index = sources.findIndex((s) => s.recipeId === recipe.id);
  if (index >= 0) {
    sources[index] = {
      ...sources[index]!,
      title: recipe.title,
      multiplier: roundAmount(sources[index]!.multiplier + multiplier) ?? multiplier,
    };
  } else {
    sources.push({
      recipeId: recipe.id,
      title: recipe.title,
      multiplier,
    });
  }
  return {
    sources,
    items: rebuildShoppingItems(sources, recipes, state.items),
  };
}

export function setSourceMultiplier(
  state: ShoppingListState,
  recipeId: string,
  multiplier: number,
  recipes: ShoppingRecipe[],
): ShoppingListState {
  if (!(multiplier > 0)) return state;
  const sources = state.sources.map((s) =>
    s.recipeId === recipeId
      ? { ...s, multiplier: roundAmount(multiplier) ?? multiplier }
      : s,
  );
  return {
    sources,
    items: rebuildShoppingItems(sources, recipes, state.items),
  };
}

export function removeSource(
  state: ShoppingListState,
  recipeId: string,
  recipes: ShoppingRecipe[],
): ShoppingListState {
  const sources = state.sources.filter((s) => s.recipeId !== recipeId);
  return {
    sources,
    items: rebuildShoppingItems(sources, recipes, state.items),
  };
}

export function formatShoppingItem(item: ShoppingListItem): string {
  const qty = formatQuantity(item.amount, item.unit);
  return qty ? `${qty} ${item.label}` : item.label;
}

export function toggleShoppingItem(
  state: ShoppingListState,
  id: string,
): ShoppingListState {
  return {
    ...state,
    items: state.items.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item,
    ),
  };
}

export function removeShoppingItem(
  state: ShoppingListState,
  id: string,
): ShoppingListState {
  return {
    ...state,
    items: state.items.filter((item) => item.id !== id),
  };
}

export function clearCheckedItems(state: ShoppingListState): ShoppingListState {
  return {
    ...state,
    items: state.items.filter((item) => !item.checked),
  };
}

export function clearShoppingList(): ShoppingListState {
  return emptyShoppingList();
}
