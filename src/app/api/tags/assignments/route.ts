import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const raw = Array.isArray(body.updates) ? body.updates : null;
  if (!raw) {
    return NextResponse.json({ error: "Neplatná data." }, { status: 400 });
  }

  const updates: { tagId: string; recipeIds: string[] }[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const tagId = typeof item.tagId === "string" ? item.tagId : "";
    const recipeIds = Array.isArray(item.recipeIds)
      ? item.recipeIds.filter(
          (id: unknown): id is string => typeof id === "string",
        )
      : null;
    if (!tagId || !recipeIds) {
      return NextResponse.json({ error: "Neplatná data." }, { status: 400 });
    }
    updates.push({ tagId, recipeIds });
  }

  if (updates.length === 0) {
    return NextResponse.json({ ok: true });
  }

  try {
    const tagIds = [...new Set(updates.map((u) => u.tagId))];
    const tags = await prisma.tag.findMany({
      where: { id: { in: tagIds } },
      select: { id: true },
    });
    if (tags.length !== tagIds.length) {
      return NextResponse.json(
        { error: "Některý ze štítků neexistuje." },
        { status: 404 },
      );
    }

    const allRecipeIds = [
      ...new Set(updates.flatMap((u) => u.recipeIds.filter(Boolean))),
    ];
    if (allRecipeIds.length > 0) {
      const recipes = await prisma.recipe.findMany({
        where: { id: { in: allRecipeIds } },
        select: { id: true },
      });
      if (recipes.length !== allRecipeIds.length) {
        return NextResponse.json(
          { error: "Některý z receptů neexistuje." },
          { status: 404 },
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const update of updates) {
        const recipeIds = [...new Set(update.recipeIds.filter(Boolean))];
        await tx.recipeTag.deleteMany({ where: { tagId: update.tagId } });
        if (recipeIds.length > 0) {
          await tx.recipeTag.createMany({
            data: recipeIds.map((recipeId) => ({
              tagId: update.tagId,
              recipeId,
            })),
          });
        }
      }
    });

    await prisma.tag.deleteMany({
      where: { recipes: { none: {} } },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Uložení selhalo";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
