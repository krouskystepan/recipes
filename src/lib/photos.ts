import { mkdir, unlink, writeFile } from "fs/promises";
import path from "path";
import sharp from "sharp";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_EDGE = 1600;

export function getUploadDir() {
  return path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.UPLOAD_DIR || "uploads");
}

export function getRecipePhotoDir() {
  return path.join(getUploadDir(), "recipes");
}

export async function processAndSaveRecipePhoto(
  recipeId: string,
  buffer: Buffer,
  mimeType: string,
): Promise<string> {
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
  if (!allowed.includes(mimeType)) {
    throw new Error("Nepodporovaný formát. Použij JPG, PNG nebo WebP.");
  }
  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Soubor je příliš velký (max 10 MB).");
  }

  const dir = getRecipePhotoDir();
  await mkdir(dir, { recursive: true });

  const relative = `recipes/${recipeId}.webp`;
  const absolute = path.join(getUploadDir(), relative);

  const out = await sharp(buffer)
    .rotate()
    .resize({
      width: MAX_EDGE,
      height: MAX_EDGE,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 80 })
    .toBuffer();

  await writeFile(absolute, out);
  return relative;
}

export async function deleteRecipePhoto(photoPath: string | null | undefined) {
  if (!photoPath) return;
  try {
    await unlink(path.join(/*turbopackIgnore: true*/ getUploadDir(), photoPath));
  } catch {
    // ignore missing file
  }
}

/** Save photo bytes onto a recipe (replaces any existing photo). */
export async function attachRecipePhoto(
  recipeId: string,
  buffer: Buffer,
  mimeType: string,
  previousPhotoPath?: string | null,
) {
  await deleteRecipePhoto(previousPhotoPath);
  return processAndSaveRecipePhoto(recipeId, buffer, mimeType);
}
