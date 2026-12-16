import { prisma } from "@/lib/db";
import { normalizeTagName, slugify } from "@/lib/utils";
import type { RecipeImport } from "@/lib/recipe-schema";
import type { Prisma } from "@prisma/client";

export const recipeInclude = {
  ingredients: { orderBy: { sortOrder: "asc" as const } },
  steps: { orderBy: { sortOrder: "asc" as const } },
  tags: { include: { tag: true } },
  createdBy: { select: { id: true, name: true } },
  updatedBy: { select: { id: true, name: true } },
} satisfies Prisma.RecipeInclude;

export type RecipeFull = Prisma.RecipeGetPayload<{ include: typeof recipeInclude }>;

async function ensureTags(names: string[]) {
  const tags = [];
  for (const name of names) {
    const normalized = normalizeTagName(name);
    if (!normalized) continue;
    const slug = slugify(normalized) || normalized;
    const tag = await prisma.tag.upsert({
      where: { slug },
      create: { name: normalized, slug },
      update: { name: normalized },
    });
    tags.push(tag);
  }
  return tags;
}

/** Lowercase existing tag names that were saved with capitals. */
export async function normalizeStoredTagNames() {
  const tags = await prisma.tag.findMany();
  for (const tag of tags) {
    const name = normalizeTagName(tag.name);
    if (!name || name === tag.name) continue;

    const clash = await prisma.tag.findUnique({ where: { name } });
    if (clash && clash.id !== tag.id) {
      const links = await prisma.recipeTag.findMany({
        where: { tagId: tag.id },
      });
      for (const link of links) {
        await prisma.recipeTag.upsert({
          where: {
            recipeId_tagId: {
              recipeId: link.recipeId,
              tagId: clash.id,
            },
          },
          create: { recipeId: link.recipeId, tagId: clash.id },
          update: {},
        });
      }
      await prisma.recipeTag.deleteMany({ where: { tagId: tag.id } });
      await prisma.tag.delete({ where: { id: tag.id } });
      continue;
    }

    await prisma.tag.update({
      where: { id: tag.id },
      data: { name },
    });
  }
}

/** Remove tags that are no longer attached to any recipe. */
export async function pruneUnusedTags() {
  await prisma.tag.deleteMany({
    where: { recipes: { none: {} } },
  });
}

export async function listUsedTags() {
  const tags = await prisma.tag.findMany({
    where: { recipes: { some: {} } },
    include: { _count: { select: { recipes: true } } },
  });

  return tags
    .map((tag) => ({
      id: tag.id,
      name: tag.name,
      slug: tag.slug,
      count: tag._count.recipes,
    }))
    .sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "cs"),
    );
}

export type TagRecipeRef = { id: string; title: string };

export async function listTagsWithRecipes() {
  const tags = await prisma.tag.findMany({
    where: { recipes: { some: {} } },
    include: {
      recipes: {
        include: {
          recipe: { select: { id: true, title: true } },
        },
      },
    },
  });

  return tags
    .map((tag) => {
      const recipes = tag.recipes
        .map((link) => link.recipe)
        .sort((a, b) => a.title.localeCompare(b.title, "cs"));
      return {
        id: tag.id,
        name: tag.name,
        slug: tag.slug,
        count: recipes.length,
        recipes,
      };
    })
    .sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name, "cs"),
    );
}

export async function listRecipeTitles() {
  const recipes = await prisma.recipe.findMany({
    select: { id: true, title: true },
    orderBy: { title: "asc" },
  });
  return recipes.sort((a, b) => a.title.localeCompare(b.title, "cs"));
}

export class TagConflictError extends Error {
  constructor(
    message: string,
    public readonly conflict: { id: string; name: string },
  ) {
    super(message);
    this.name = "TagConflictError";
  }
}

export async function renameTag(id: string, rawName: string) {
  const name = normalizeTagName(rawName);
  if (!name) {
    throw new Error("Název štítku nesmí být prázdný.");
  }

  const tag = await prisma.tag.findUnique({ where: { id } });
  if (!tag) {
    throw new Error("Štítek nenalezen.");
  }

  const slug = slugify(name) || name;
  if (tag.name === name && tag.slug === slug) {
    return tag;
  }

  const clash = await prisma.tag.findFirst({
    where: {
      OR: [{ name }, { slug }],
      NOT: { id },
    },
  });
  if (clash) {
    throw new TagConflictError(
      `Štítek „${clash.name}“ už existuje. Slouč je místo přejmenování.`,
      { id: clash.id, name: clash.name },
    );
  }

  return prisma.tag.update({
    where: { id },
    data: { name, slug },
  });
}

/**
 * Merge tags into one. The kept row is the one with the most recipes;
 * its name becomes all selected names joined with " - " (rename later).
 */
export async function mergeTags(tagIds: string[]) {
  const ids = [...new Set(tagIds.filter(Boolean))];
  if (ids.length < 2) {
    throw new Error("Vyber aspoň dva štítky ke sloučení.");
  }

  const tags = await prisma.tag.findMany({
    where: { id: { in: ids } },
    include: { _count: { select: { recipes: true } } },
  });
  if (tags.length !== ids.length) {
    throw new Error("Některý ze štítků neexistuje.");
  }

  // Preserve caller order for the combined name.
  const byId = new Map(tags.map((t) => [t.id, t]));
  const ordered = ids.map((id) => byId.get(id)!);
  const combinedName = normalizeTagName(
    ordered.map((t) => t.name).join(" - "),
  );
  if (!combinedName) {
    throw new Error("Název štítku nesmí být prázdný.");
  }

  const target = [...ordered].sort(
    (a, b) =>
      b._count.recipes - a._count.recipes ||
      a.name.localeCompare(b.name, "cs"),
  )[0]!;
  const sources = ordered.filter((t) => t.id !== target.id);

  let slug = slugify(combinedName) || combinedName;
  const slugClash = await prisma.tag.findFirst({
    where: { slug, NOT: { id: target.id } },
  });
  if (slugClash) {
    slug = `${slug}-${target.id.slice(-6)}`;
  }

  await prisma.$transaction(async (tx) => {
    for (const source of sources) {
      const links = await tx.recipeTag.findMany({
        where: { tagId: source.id },
      });
      for (const link of links) {
        await tx.recipeTag.upsert({
          where: {
            recipeId_tagId: {
              recipeId: link.recipeId,
              tagId: target.id,
            },
          },
          create: { recipeId: link.recipeId, tagId: target.id },
          update: {},
        });
      }
      await tx.recipeTag.deleteMany({ where: { tagId: source.id } });
      await tx.tag.delete({ where: { id: source.id } });
    }

    await tx.tag.update({
      where: { id: target.id },
      data: { name: combinedName, slug },
    });
  });

  return prisma.tag.findUniqueOrThrow({
    where: { id: target.id },
    include: { _count: { select: { recipes: true } } },
  });
}

function recipeContentFromImport(data: RecipeImport, userId: string) {
  return {
    title: data.title.trim(),
    basePortions: data.basePortions ?? 1,
    portionLabel: data.portionLabel || "porcí",
    notes: data.notes ?? "",
    updatedById: userId,
    ingredients: {
      create: (data.ingredients ?? []).map((ing, i) => ({
        sortOrder: i,
        amount: ing.amount ?? null,
        unit: ing.unit ?? null,
        name: ing.name.trim(),
        scalable: ing.scalable ?? ing.amount != null,
      })),
    },
    steps: {
      create: (data.steps ?? [])
        .filter((s) => s.trim())
        .map((text, i) => ({
          sortOrder: i,
          text: text.trim(),
        })),
    },
  };
}

export async function createRecipeFromImport(
  data: RecipeImport,
  userId: string,
  opts?: { id?: string },
) {
  const tags = await ensureTags(data.tags ?? []);
  const content = recipeContentFromImport(data, userId);
  const preserveId = opts?.id?.trim() || data.id?.trim() || undefined;

  const recipe = await prisma.recipe.create({
    data: {
      ...(preserveId ? { id: preserveId } : {}),
      ...content,
      createdById: userId,
      tags: {
        create: tags.map((t) => ({ tagId: t.id })),
      },
    },
    include: recipeInclude,
  });

  await pruneUnusedTags();
  return recipe;
}

export async function updateRecipeFromImport(
  id: string,
  data: RecipeImport,
  userId: string,
) {
  const existing = await prisma.recipe.findUnique({ where: { id } });
  if (!existing) return null;

  const tags = await ensureTags(data.tags ?? []);
  const content = recipeContentFromImport(data, userId);

  await prisma.$transaction([
    prisma.ingredient.deleteMany({ where: { recipeId: id } }),
    prisma.step.deleteMany({ where: { recipeId: id } }),
    prisma.recipeTag.deleteMany({ where: { recipeId: id } }),
    prisma.recipe.update({
      where: { id },
      data: {
        ...content,
        tags: {
          create: tags.map((t) => ({ tagId: t.id })),
        },
      },
    }),
  ]);

  await pruneUnusedTags();

  return prisma.recipe.findUnique({
    where: { id },
    include: recipeInclude,
  });
}

export function recipeToExport(recipe: RecipeFull) {
  return {
    id: recipe.id,
    title: recipe.title,
    basePortions: recipe.basePortions,
    portionLabel: recipe.portionLabel,
    tags: recipe.tags.map((t) => t.tag.name),
    ingredients: recipe.ingredients.map((ing) => ({
      amount: ing.amount,
      unit: ing.unit,
      name: ing.name,
      scalable: ing.scalable,
    })),
    steps: recipe.steps.map((s) => s.text),
    notes: recipe.notes,
  };
}

export async function listRecipes(opts: {
  q?: string;
  tagSlugs?: string[];
  favoritesOnly?: boolean;
  userId?: string;
}) {
  const where: Prisma.RecipeWhereInput = {};

  if (opts.q?.trim()) {
    const q = opts.q.trim();
    where.OR = [
      { title: { contains: q } },
      { ingredients: { some: { name: { contains: q } } } },
      { notes: { contains: q } },
    ];
  }

  if (opts.tagSlugs?.length) {
    where.AND = opts.tagSlugs.map((slug) => ({
      tags: { some: { tag: { slug } } },
    }));
  }

  if (opts.favoritesOnly && opts.userId) {
    where.favorites = { some: { userId: opts.userId } };
  }

  const recipes = await prisma.recipe.findMany({
    where,
    include: {
      tags: { include: { tag: true } },
      ingredients: {
        select: { name: true, amount: true, unit: true, scalable: true },
        orderBy: { sortOrder: "asc" },
      },
      favorites: opts.userId
        ? {
            where: { userId: opts.userId },
            select: { userId: true },
          }
        : false,
      createdBy: { select: { name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  return recipes.map((r) => ({
    ...r,
    isFavorite: opts.userId
      ? Array.isArray(r.favorites) && r.favorites.length > 0
      : false,
    favorites: undefined,
  }));
}

export async function getRecentVisits(userId: string, limit = 3) {
  return prisma.recipeVisit.findMany({
    where: { userId },
    orderBy: { visitedAt: "desc" },
    take: limit,
    include: {
      recipe: {
        select: {
          id: true,
          title: true,
          photoPath: true,
        },
      },
    },
  });
}

export async function recordVisit(userId: string, recipeId: string) {
  await prisma.recipeVisit.upsert({
    where: {
      userId_recipeId: { userId, recipeId },
    },
    create: { userId, recipeId },
    update: { visitedAt: new Date() },
  });
}
