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

export function buildChatGptPrompt(existingTags: string[] = []) {
  const tags = existingTags.map((t) => t.trim()).filter(Boolean);
  const tagsBlock =
    tags.length > 0
      ? `- tags = pole krátkých českých štítků
- PŘEDNOSTNĚ použij štítky z tohoto seznamu (stejný pravopis): ${tags.map((t) => `„${t}“`).join(", ")}
- Nový štítek přidej JEN když se žádný stávající nehodí; drž stejný styl (krátké, česky, množné/obecné názvy)`
      : `- tags = krátké české štítky (např. pečivo, dezerty, rychlé)`;

  const exampleTags =
    tags.length > 0
      ? JSON.stringify(tags.slice(0, Math.min(2, tags.length)))
      : '["pečivo", "dezerty"]';

  return `Převádím recepty do JSON pro aplikaci. Vrať POUZE platný JSON (bez markdownu) podle tohoto schématu:

{
  "title": "název receptu",
  "basePortions": 12,
  "portionLabel": "ks",
  "tags": ${exampleTags},
  "ingredients": [
    { "amount": 115, "unit": "g", "name": "rozpuštěného másla" },
    { "amount": null, "unit": null, "name": "Vanilkový cukr" }
  ],
  "steps": ["krok 1", "krok 2"],
  "notes": "poznámky, teplota trouby atd."
}

Pravidla:
- title = jen název jídla; VYNECH jména lidí a dedications (např. „Perníky od Václava“ → „Perníky“, „Bábovka od babičky Anny“ → „Bábovka“)
- notes a steps: taky bez osobních jmen / „od XY“, pokud to není nutné pro recept
- amount je číslo nebo null (když množství chybí, např. „špetka“, „vanilkový cukr“)
- unit je např. g, kg, ml, l, ks, lžíce, lžička, hrnek, nebo null
- basePortions = základní počet porcí/kusů z receptu (když nevíš, dej 1)
- portionLabel = „ks“, „porcí“ apod.
- steps = postupy jako pole řetězců
${tagsBlock}

Tady je recept:

`;
}
