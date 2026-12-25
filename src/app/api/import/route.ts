import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { mimeFromPhotoName, parseBackupZip } from "@/lib/backup";
import { attachRecipePhoto } from "@/lib/photos";
import { recipeImportArraySchema } from "@/lib/recipe-schema";
import {
  createRecipeFromImport,
  updateRecipeFromImport,
} from "@/lib/recipes";

export const runtime = "nodejs";

type ImportMode = "create" | "upsert";

function normalizeTitle(title: string) {
  return title.trim().toLocaleLowerCase("cs");
}

/** Stable unique id for recipes that came from a legacy backup without `id`. */
function newRecipeId() {
  return `c${Date.now().toString(36)}${randomBytes(10).toString("hex")}`;
}

function resolveJsonPayload(body: unknown): {
  mode: ImportMode;
  recipes: unknown;
} {
  if (
    body &&
    typeof body === "object" &&
    !Array.isArray(body) &&
    "recipes" in body
  ) {
    const envelope = body as { mode?: unknown; recipes?: unknown };
    const mode: ImportMode =
      envelope.mode === "upsert" ? "upsert" : "create";
    return { mode, recipes: envelope.recipes };
  }
  return { mode: "create", recipes: body };
}

async function applyPhoto(
  recipeId: string,
  photoFile: string | undefined,
  photos: Map<string, Buffer> | undefined,
  userId: string,
) {
  if (!photoFile || !photos?.size) return false;
  const key = photoFile.replace(/\\/g, "/").replace(/^\.\//, "");
  const bytes = photos.get(key) ?? photos.get(key.replace(/^\/+/, ""));
  if (!bytes) return false;

  const existing = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { photoPath: true },
  });

  const relative = await attachRecipePhoto(
    recipeId,
    bytes,
    mimeFromPhotoName(key),
    existing?.photoPath,
  );
  await prisma.recipe.update({
    where: { id: recipeId },
    data: { photoPath: relative, updatedById: userId },
  });
  return true;
}

/**
 * Give every imported recipe an id:
 * - keep backup id when present
 * - legacy (no id) + same title in DB → reuse that recipe's id (update)
 * - legacy (no id) + new recipe → generate id and create with it
 */
function resolveImportId(
  backupId: string | undefined,
  titleKey: string,
  mode: ImportMode,
  existingIds: Set<string>,
  titleToId: Map<string, string>,
): { id: string; assigned: boolean; fromTitle: boolean } {
  const fromBackup = backupId?.trim() || undefined;
  if (fromBackup) {
    return { id: fromBackup, assigned: false, fromTitle: false };
  }

  if (mode === "upsert" && titleKey) {
    const byTitle = titleToId.get(titleKey);
    if (byTitle) {
      return { id: byTitle, assigned: true, fromTitle: true };
    }
  }

  // Brand-new recipe (or create mode) — mint an id so future backups can match it
  let id = newRecipeId();
  while (existingIds.has(id)) {
    id = newRecipeId();
  }
  return { id, assigned: true, fromTitle: false };
}

async function runImport(
  rawRecipes: unknown,
  mode: ImportMode,
  userId: string,
  photos?: Map<string, Buffer>,
) {
  const parsed = recipeImportArraySchema.safeParse(rawRecipes);
  if (!parsed.success) {
    return NextResponse.json({ error: "Neplatný JSON" }, { status: 400 });
  }

  const items = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
  const created: Array<{ id: string; title: string }> = [];
  const updated: Array<{ id: string; title: string }> = [];
  let photosAttached = 0;
  let idsAssigned = 0;
  let matchedByTitle = 0;

  const existingIds = new Set<string>();
  const titleToId = new Map<string, string>();

  const existing = await prisma.recipe.findMany({
    select: { id: true, title: true, updatedAt: true },
    orderBy: { updatedAt: "desc" },
  });
  for (const recipe of existing) {
    existingIds.add(recipe.id);
    const key = normalizeTitle(recipe.title);
    if (key && !titleToId.has(key)) {
      titleToId.set(key, recipe.id);
    }
  }

  for (const item of items) {
    const { photoFile, id: backupId, ...recipeData } = item;
    const titleKey = normalizeTitle(item.title);
    const resolved = resolveImportId(
      backupId,
      titleKey,
      mode,
      existingIds,
      titleToId,
    );

    if (resolved.assigned) idsAssigned += 1;
    if (resolved.fromTitle) matchedByTitle += 1;

    let recipeId: string;
    let title: string;

    const shouldUpdate =
      mode === "upsert" && existingIds.has(resolved.id);

    if (shouldUpdate) {
      const recipe = await updateRecipeFromImport(
        resolved.id,
        { ...recipeData, title: item.title },
        userId,
        { createMissingTags: true },
      );
      if (!recipe) continue;
      recipeId = recipe.id;
      title = recipe.title;
      updated.push({ id: recipeId, title });
    } else {
      // create mode: never reuse an existing id — mint a fresh one if needed
      let createId = resolved.id;
      if (mode === "create" && existingIds.has(createId)) {
        createId = newRecipeId();
        while (existingIds.has(createId)) {
          createId = newRecipeId();
        }
        idsAssigned += 1;
      }

      let recipe;
      try {
        recipe = await createRecipeFromImport(recipeData, userId, {
          id: createId,
          createMissingTags: true,
        });
      } catch {
        recipe = await createRecipeFromImport(recipeData, userId, {
          createMissingTags: true,
        });
      }

      recipeId = recipe.id;
      title = recipe.title;
      created.push({ id: recipeId, title });
    }

    existingIds.add(recipeId);
    if (titleKey) titleToId.set(titleKey, recipeId);

    if (await applyPhoto(recipeId, photoFile, photos, userId)) {
      photosAttached += 1;
    }
  }

  return NextResponse.json({
    mode,
    created,
    updated,
    counts: {
      created: created.length,
      updated: updated.length,
      photos: photosAttached,
      idsAssigned,
      matchedByTitle,
      total: created.length + updated.length,
    },
  });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const form = await req.formData();
    const mode: ImportMode =
      form.get("mode") === "upsert" ? "upsert" : "create";
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Chybí soubor" }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const name = file.name.toLowerCase();
    const isZip =
      name.endsWith(".zip") ||
      file.type === "application/zip" ||
      file.type === "application/x-zip-compressed";

    if (isZip) {
      try {
        const { recipes, photos } = await parseBackupZip(buffer);
        return runImport(recipes, mode, session.user.id, photos);
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error ? err.message : "Neplatný ZIP zálohy",
          },
          { status: 400 },
        );
      }
    }

    try {
      const raw = JSON.parse(buffer.toString("utf8")) as unknown;
      const recipes =
        raw &&
        typeof raw === "object" &&
        !Array.isArray(raw) &&
        "recipes" in raw
          ? (raw as { recipes: unknown }).recipes
          : raw;
      return runImport(recipes, mode, session.user.id);
    } catch {
      return NextResponse.json({ error: "Neplatný JSON" }, { status: 400 });
    }
  }

  const body = await req.json();
  const { mode, recipes } = resolveJsonPayload(body);
  return runImport(recipes, mode, session.user.id);
}
