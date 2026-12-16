import { readFile } from "fs/promises";
import path from "path";
import JSZip from "jszip";
import { getUploadDir } from "@/lib/photos";
import { recipeToExport, type RecipeFull } from "@/lib/recipes";

export const BACKUP_RECIPES_FILE = "recipes.json";

export type BackupRecipeExport = ReturnType<typeof recipeToExport> & {
  photoFile?: string;
};

function normalizeZipPath(name: string) {
  return name.replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, "");
}

async function readPhotoBytes(photoPath: string) {
  try {
    return await readFile(
      path.join(/*turbopackIgnore: true*/ getUploadDir(), photoPath),
    );
  } catch {
    return null;
  }
}

export async function buildRecipesBackupZip(recipes: RecipeFull[]) {
  const zip = new JSZip();
  const photosFolder = zip.folder("photos");
  const payload: BackupRecipeExport[] = [];

  for (const recipe of recipes) {
    const base = recipeToExport(recipe);
    if (!recipe.photoPath || !photosFolder) {
      payload.push(base);
      continue;
    }

    const bytes = await readPhotoBytes(recipe.photoPath);
    if (!bytes) {
      payload.push(base);
      continue;
    }

    const ext = path.extname(recipe.photoPath) || ".webp";
    const fileName = `${recipe.id}${ext}`;
    photosFolder.file(fileName, bytes);
    payload.push({ ...base, photoFile: `photos/${fileName}` });
  }

  zip.file(BACKUP_RECIPES_FILE, JSON.stringify(payload, null, 2));

  return Buffer.from(
    await zip.generateAsync({
      type: "uint8array",
      compression: "DEFLATE",
      compressionOptions: { level: 6 },
    }),
  );
}

export async function parseBackupZip(buffer: ArrayBuffer | Buffer | Uint8Array) {
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter((f) => !f.dir);

  const recipesEntry =
    zip.file(BACKUP_RECIPES_FILE) ??
    entries.find((f) => normalizeZipPath(f.name).endsWith(".json")) ??
    null;

  if (!recipesEntry) {
    throw new Error("V ZIP chybí recipes.json");
  }

  const raw = JSON.parse(await recipesEntry.async("string")) as unknown;
  const photos = new Map<string, Buffer>();

  for (const entry of entries) {
    const name = normalizeZipPath(entry.name);
    if (!name.startsWith("photos/")) continue;
    const bytes = await entry.async("uint8array");
    photos.set(name, Buffer.from(bytes));
  }

  return { recipes: raw, photos };
}

export function mimeFromPhotoName(name: string) {
  const ext = path.extname(name).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  return "image/webp";
}
