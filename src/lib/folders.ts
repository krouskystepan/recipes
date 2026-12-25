import { prisma } from "@/lib/db";
import {
  folderNameKey,
  normalizeFolderName,
  parseFolderIcon,
} from "@/lib/folder-icons";
import type { FolderRecipeItem, FolderSummary } from "@/lib/folder-types";

export type { FolderRecipeItem, FolderSummary };

function toSummary(folder: {
  id: string;
  name: string;
  icon: string;
  updatedAt: Date;
  _count: { recipes: number };
}): FolderSummary {
  return {
    id: folder.id,
    name: folder.name,
    icon: folder.icon,
    count: folder._count.recipes,
    updatedAt: folder.updatedAt.toISOString(),
  };
}

export async function listFolders() {
  const folders = await prisma.folder.findMany({
    include: { _count: { select: { recipes: true } } },
  });

  return folders
    .map(toSummary)
    .sort((a, b) => a.name.localeCompare(b.name, "cs", { sensitivity: "base" }));
}

export async function listFoldersForRecipe(recipeId: string) {
  const folders = await prisma.folder.findMany({
    include: {
      _count: { select: { recipes: true } },
      recipes: {
        where: { recipeId },
        select: { recipeId: true },
      },
    },
  });

  return folders
    .map((folder) => ({
      ...toSummary(folder),
      contains: folder.recipes.length > 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "cs", { sensitivity: "base" }));
}

async function findNameClash(name: string, exceptId?: string) {
  const key = folderNameKey(name);
  const folders = await prisma.folder.findMany({
    where: exceptId ? { NOT: { id: exceptId } } : undefined,
    select: { id: true, name: true },
  });
  return folders.find((folder) => folderNameKey(folder.name) === key) ?? null;
}

export async function createFolder(rawName: string, rawIcon?: unknown) {
  const name = normalizeFolderName(rawName);
  if (!name) {
    throw new Error("Název složky nesmí být prázdný.");
  }
  if (name.length > 40) {
    throw new Error("Název složky je příliš dlouhý.");
  }

  const clash = await findNameClash(name);
  if (clash) {
    throw new Error(`Složka „${clash.name}“ už existuje.`);
  }

  const folder = await prisma.folder.create({
    data: {
      name,
      icon: parseFolderIcon(rawIcon),
    },
    include: { _count: { select: { recipes: true } } },
  });

  return toSummary(folder);
}

export async function getFolder(folderId: string) {
  return prisma.folder.findUnique({
    where: { id: folderId },
    include: { _count: { select: { recipes: true } } },
  });
}

export async function updateFolder(
  folderId: string,
  data: { name?: string; icon?: unknown },
) {
  const existing = await getFolder(folderId);
  if (!existing) {
    throw new Error("Složka nenalezena.");
  }

  const nextName =
    data.name === undefined ? existing.name : normalizeFolderName(data.name);
  if (!nextName) {
    throw new Error("Název složky nesmí být prázdný.");
  }
  if (nextName.length > 40) {
    throw new Error("Název složky je příliš dlouhý.");
  }

  if (folderNameKey(nextName) !== folderNameKey(existing.name)) {
    const clash = await findNameClash(nextName, folderId);
    if (clash) {
      throw new Error(`Složka „${clash.name}“ už existuje.`);
    }
  }

  const folder = await prisma.folder.update({
    where: { id: folderId },
    data: {
      name: nextName,
      icon: data.icon === undefined ? existing.icon : parseFolderIcon(data.icon),
    },
    include: { _count: { select: { recipes: true } } },
  });

  return toSummary(folder);
}

export async function deleteFolder(folderId: string) {
  const existing = await getFolder(folderId);
  if (!existing) {
    throw new Error("Složka nenalezena.");
  }
  await prisma.folder.delete({ where: { id: folderId } });
}

export async function listFolderRecipes(
  folderId: string,
  userId?: string,
): Promise<{ folder: FolderSummary; recipes: FolderRecipeItem[] } | null> {
  const folder = await prisma.folder.findUnique({
    where: { id: folderId },
    include: {
      _count: { select: { recipes: true } },
      recipes: {
        include: {
          recipe: {
            include: {
              tags: { include: { tag: true } },
              ingredients: {
                select: { name: true },
                orderBy: { sortOrder: "asc" },
              },
              favorites: userId
                ? {
                    where: { userId },
                    select: { userId: true },
                  }
                : false,
            },
          },
        },
      },
    },
  });
  if (!folder) return null;

  const recipes = folder.recipes
    .map((link) => {
      const recipe = link.recipe;
      return {
        id: recipe.id,
        title: recipe.title,
        photoPath: recipe.photoPath,
        updatedAt: recipe.updatedAt.toISOString(),
        isFavorite: Array.isArray(recipe.favorites) && recipe.favorites.length > 0,
        tags: recipe.tags.map((t) => ({
          id: t.tag.id,
          name: t.tag.name,
          slug: t.tag.slug,
        })),
        ingredientNames: recipe.ingredients.map((i) => i.name),
      };
    })
    .sort((a, b) =>
      a.title.localeCompare(b.title, "cs", { sensitivity: "base" }),
    );

  return { folder: toSummary(folder), recipes };
}

export async function setFolderRecipes(folderId: string, recipeIds: string[]) {
  const folder = await getFolder(folderId);
  if (!folder) {
    throw new Error("Složka nenalezena.");
  }

  const uniqueIds = [...new Set(recipeIds.filter(Boolean))];
  if (uniqueIds.length > 0) {
    const recipes = await prisma.recipe.findMany({
      where: { id: { in: uniqueIds } },
      select: { id: true },
    });
    if (recipes.length !== uniqueIds.length) {
      throw new Error("Některý z receptů neexistuje.");
    }
  }

  await prisma.$transaction([
    prisma.folderRecipe.deleteMany({ where: { folderId } }),
    ...(uniqueIds.length
      ? [
          prisma.folderRecipe.createMany({
            data: uniqueIds.map((recipeId) => ({ folderId, recipeId })),
          }),
        ]
      : []),
  ]);
}

export async function addRecipeToFolder(folderId: string, recipeId: string) {
  const folder = await getFolder(folderId);
  if (!folder) {
    throw new Error("Složka nenalezena.");
  }
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { id: true },
  });
  if (!recipe) {
    throw new Error("Recept nenalezen.");
  }

  await prisma.folderRecipe.upsert({
    where: { folderId_recipeId: { folderId, recipeId } },
    create: { folderId, recipeId },
    update: {},
  });
  await prisma.folder.update({
    where: { id: folderId },
    data: { updatedAt: new Date() },
  });
}

export async function removeRecipeFromFolder(folderId: string, recipeId: string) {
  const folder = await getFolder(folderId);
  if (!folder) {
    throw new Error("Složka nenalezena.");
  }
  await prisma.folderRecipe.deleteMany({ where: { folderId, recipeId } });
}

export async function setRecipeFolders(recipeId: string, folderIds: string[]) {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: { id: true },
  });
  if (!recipe) {
    throw new Error("Recept nenalezen.");
  }

  const uniqueIds = [...new Set(folderIds.filter(Boolean))];
  const existing = await prisma.folder.findMany({
    select: { id: true },
  });
  const existingIds = new Set(existing.map((f) => f.id));
  for (const id of uniqueIds) {
    if (!existingIds.has(id)) {
      throw new Error("Některá složka neexistuje.");
    }
  }

  const current = await prisma.folderRecipe.findMany({
    where: { recipeId },
    select: { folderId: true },
  });
  const currentIds = new Set(current.map((row) => row.folderId));
  const nextIds = new Set(uniqueIds);

  const toAdd = uniqueIds.filter((id) => !currentIds.has(id));
  const toRemove = [...currentIds].filter((id) => !nextIds.has(id));

  await prisma.$transaction([
    ...(toRemove.length
      ? [
          prisma.folderRecipe.deleteMany({
            where: { recipeId, folderId: { in: toRemove } },
          }),
        ]
      : []),
    ...(toAdd.length
      ? [
          prisma.folderRecipe.createMany({
            data: toAdd.map((folderId) => ({ folderId, recipeId })),
          }),
        ]
      : []),
  ]);
}
