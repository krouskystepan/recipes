import { NextResponse } from "next/server";
import { auth, canDeleteRecipes } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recipeImportSchema } from "@/lib/recipe-schema";
import { recipeInclude, recordVisit, resolveExistingTags } from "@/lib/recipes";
import { setRecipeFolders } from "@/lib/folders";
import { deleteRecipePhoto } from "@/lib/photos";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ...recipeInclude,
      favorites: session?.user
        ? {
            where: { userId: session.user.id },
            select: { userId: true },
          }
        : false,
    },
  });

  if (!recipe) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }

  if (session?.user) {
    await recordVisit(session.user.id, id);
  }

  return NextResponse.json({
    ...recipe,
    isFavorite:
      session?.user && Array.isArray(recipe.favorites)
        ? recipe.favorites.length > 0
        : false,
    favorites: undefined,
  });
}

export async function PUT(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const { id } = await params;
  const existing = await prisma.recipe.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = recipeImportSchema.safeParse({
    ...body,
    ingredients: body.ingredients ?? [],
    steps: body.steps ?? [],
    tags: body.tags ?? [],
  });

  if (!parsed.success) {
    return NextResponse.json({ error: "Neplatná data" }, { status: 400 });
  }

  const data = parsed.data;

  if (body.removePhoto && existing.photoPath) {
    await deleteRecipePhoto(existing.photoPath);
  }

  const tagRecords = await resolveExistingTags(data.tags ?? []);

  await prisma.$transaction([
    prisma.ingredient.deleteMany({ where: { recipeId: id } }),
    prisma.step.deleteMany({ where: { recipeId: id } }),
    prisma.recipeTag.deleteMany({ where: { recipeId: id } }),
    prisma.recipe.update({
      where: { id },
      data: {
        title: data.title.trim(),
        basePortions: data.basePortions ?? 1,
        portionLabel: data.portionLabel || "porcí",
        notes: data.notes ?? "",
        updatedById: session.user.id,
        photoPath: body.removePhoto ? null : existing.photoPath,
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
            .map((text, i) => ({ sortOrder: i, text: text.trim() })),
        },
        tags: {
          create: tagRecords.map((t) => ({ tagId: t.id })),
        },
      },
    }),
  ]);

  if (Array.isArray(body.folderIds)) {
    const folderIds = body.folderIds.filter(
      (value: unknown): value is string => typeof value === "string",
    );
    try {
      await setRecipeFolders(id, folderIds);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Složky se nepodařilo uložit";
      return NextResponse.json({ id, warning: message });
    }
  }

  return NextResponse.json({ id });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  if (!canDeleteRecipes(session.user.role)) {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({ where: { id } });
  if (!recipe) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }

  await deleteRecipePhoto(recipe.photoPath);
  await prisma.recipe.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
