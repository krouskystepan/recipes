import { z } from "zod";

/** ChatGPT often sends amounts as strings ("115") — coerce to number. */
const nullableNumber = z.preprocess((value) => {
  if (value === "" || value === undefined) return undefined;
  if (value === null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim().replace(",", ".");
    if (trimmed === "" || trimmed.toLowerCase() === "null") return null;
    const n = Number(trimmed);
    return Number.isFinite(n) ? n : value;
  }
  return value;
}, z.number().nullable().optional());

export const ingredientSchema = z.object({
  amount: nullableNumber,
  unit: z.string().nullable().optional(),
  name: z.string().min(1),
  scalable: z.boolean().optional(),
});

export const recipeImportSchema = z.object({
  /** Present in ZIP/JSON backups; optional for ChatGPT paste and legacy backups. */
  id: z.string().min(1).optional(),
  title: z.string().min(1),
  basePortions: z.preprocess((value) => {
    if (typeof value === "string") {
      const n = Number(value.trim().replace(",", "."));
      return Number.isFinite(n) ? n : value;
    }
    return value;
  }, z.number().positive().optional().default(1)),
  portionLabel: z.string().optional().default("porcí"),
  tags: z
    .array(z.string())
    .optional()
    .default([])
    .transform((tags) =>
      tags
        .map((t) => t.trim().toLocaleLowerCase("cs"))
        .filter(Boolean),
    ),
  ingredients: z.array(ingredientSchema).default([]),
  steps: z.array(z.string()).default([]),
  notes: z.string().optional().default(""),
  /** Relative path inside a ZIP backup (`photos/….webp`); ignored for plain JSON create. */
  photoFile: z.string().optional(),
});

export const recipeImportArraySchema = z.union([
  recipeImportSchema,
  z.array(recipeImportSchema).min(1),
]);

export type RecipeImport = z.infer<typeof recipeImportSchema>;
export type IngredientImport = z.infer<typeof ingredientSchema>;

/**
 * Parse pasted ChatGPT output: pretty or minified JSON both work.
 * Also strips ```json fences and surrounding prose that break JSON.parse.
 */
export function parsePastedJson(raw: string): unknown {
  let text = raw.trim().replace(/^\uFEFF/, "");

  const fence = text.match(/^```(?:json|JSON)?\s*\n?([\s\S]*?)\n?\s*```\s*$/);
  if (fence) {
    text = fence[1].trim();
  } else if (text.startsWith("```")) {
    text = text
      .replace(/^```(?:json|JSON)?\s*\n?/, "")
      .replace(/\n?\s*```\s*$/, "")
      .trim();
  }

  try {
    return JSON.parse(text);
  } catch {
    // Fall through — maybe prose around a JSON object/array
  }

  const startObj = text.indexOf("{");
  const startArr = text.indexOf("[");
  let start = -1;
  if (startObj === -1) start = startArr;
  else if (startArr === -1) start = startObj;
  else start = Math.min(startObj, startArr);

  if (start === -1) throw new SyntaxError("No JSON found");

  const open = text[start];
  const close = open === "{" ? "}" : "]";
  const end = text.lastIndexOf(close);
  if (end <= start) throw new SyntaxError("Incomplete JSON");

  return JSON.parse(text.slice(start, end + 1));
}

export function buildChatGptPrompt(existingTags: string[] = []) {
  const tags = existingTags.map((t) => t.trim()).filter(Boolean);
  const tagsBlock =
    tags.length > 0
      ? `- tags = pole nejobecnějších štítků POUZE z tohoto katalogu (stejný pravopis): ${tags.map((t) => `„${t}“`).join(", ")}
- Vyber jen štítky, které recept opravdu vystihují; když se nic nehodí, vrať prázdné pole
- Nový štítek NIKDY nevymýšlej a nic mimo katalog do tags nedávej`
      : `- tags = prázdné pole (obecné štítky spravuje jen admin)`;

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
- notes = jen praktické tipy (teplota, pečení, tipy k přípravě). Styl: neutrální čeština („Je potřeba…“, „Doporučuje se…“, „Peče se při…“). NIKDY 1. osoba („já“, „jsem zapomněla“, „peču“). NIKDY nepíš, že něco v receptu/postupu chybí nebo „není uvedeno“ — chybějící údaje do notes nedávej
- amount je číslo nebo null (když množství chybí, např. „špetka“, „vanilkový cukr“)
- unit je např. g, kg, ml, l, ks, lžíce, lžička, hrnek, nebo null
- basePortions = základní počet porcí/kusů z receptu (když nevíš, dej 1)
- portionLabel = „ks“, „porcí“ apod.
- steps = postupy jako pole řetězců
- Do JSON nedávej složky, názvy složek, folderIds ani jiná pole mimo schéma. Složky se přiřazují ručně v aplikaci
${tagsBlock}

Tady je recept:

`;
}
