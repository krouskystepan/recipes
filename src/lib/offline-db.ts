"use client";

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { RecipeDetailData } from "@/lib/recipe-types";

type CachedRecipe = RecipeDetailData & { cachedAt: number };

type CachedListItem = {
  id: string;
  title: string;
  photoPath: string | null;
  updatedAt?: string;
  tags: Array<{ name: string; slug: string }>;
  isFavorite?: boolean;
  ingredientNames?: string[];
  folderNames?: string[];
  cachedAt: number;
};

interface RecipesDB extends DBSchema {
  recipes: {
    key: string;
    value: CachedRecipe;
  };
  list: {
    key: string;
    value: CachedListItem;
  };
}

let dbPromise: Promise<IDBPDatabase<RecipesDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<RecipesDB>("recepty-offline", 1, {
      upgrade(db) {
        db.createObjectStore("recipes", { keyPath: "id" });
        db.createObjectStore("list", { keyPath: "id" });
      },
    });
  }
  return dbPromise;
}

export async function cacheRecipeList(
  items: Array<{
    id: string;
    title: string;
    photoPath: string | null;
    updatedAt?: string;
    tags: Array<{ name: string; slug: string }>;
    isFavorite?: boolean;
    ingredientNames?: string[];
    folderNames?: string[];
  }>,
) {
  const db = await getDb();
  const tx = db.transaction("list", "readwrite");
  await Promise.all([
    ...items.map((item) =>
      tx.store.put({ ...item, cachedAt: Date.now() }),
    ),
    tx.done,
  ]);
}

export async function getCachedRecipeList() {
  const db = await getDb();
  return db.getAll("list");
}

export async function cacheRecipeDetail(recipe: RecipeDetailData) {
  const db = await getDb();
  await db.put("recipes", { ...recipe, cachedAt: Date.now() });
}

export async function getCachedRecipe(id: string) {
  const db = await getDb();
  return db.get("recipes", id);
}
