import { z } from "zod";

export const ingredientSchema = z.object({
  amount: z.number().nullable().optional(),
  unit: z.string().nullable().optional(),
  name: z.string().min(1),
  scalable: z.boolean().optional(),
});

export const recipeImportSchema = z.object({
  title: z.string().min(1),
  basePortions: z.number().positive().optional().default(1),
  portionLabel: z.string().optional().default("porcí"),
  tags: z.array(z.string()).optional().default([]),
  ingredients: z.array(ingredientSchema).default([]),
  steps: z.array(z.string()).default([]),
  notes: z.string().optional().default(""),
});

export const recipeImportArraySchema = z.union([
  recipeImportSchema,
  z.array(recipeImportSchema).min(1),
]);

export type RecipeImport = z.infer<typeof recipeImportSchema>;
export type IngredientImport = z.infer<typeof ingredientSchema>;

export const CHATGPT_PROMPT = `Převádím recepty do JSON pro rodinnou aplikaci. Vrať POUZE platný JSON (bez markdownu) podle tohoto schématu:

{
  "title": "název receptu",
  "basePortions": 12,
  "portionLabel": "ks",
  "tags": ["pečivo", "dezerty"],
  "ingredients": [
    { "amount": 115, "unit": "g", "name": "rozpuštěného másla" },
    { "amount": null, "unit": null, "name": "Vanilkový cukr" }
  ],
  "steps": ["krok 1", "krok 2"],
  "notes": "poznámky, teplota trouby atd."
}

Pravidla:
- amount je číslo nebo null (když množství chybí, např. „špetka“, „vanilkový cukr“)
- unit je např. g, kg, ml, l, ks, lžíce, lžička, hrnek, nebo null
- basePortions = základní počet porcí/kusů z receptu (když nevíš, dej 1)
- portionLabel = „ks“, „porcí“ apod.
- steps = postupy jako pole řetězců
- tags = krátké české štítky (pečivo, dezerty, rychlé, …)

Tady je recept:

`;
