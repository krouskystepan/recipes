import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { recipeImportSchema } from "@/lib/recipe-schema";
import { createRecipeFromImport, listRecipes } from "@/lib/recipes";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || undefined;
  const tags = searchParams.getAll("tag").filter(Boolean);
  const favoritesOnly = searchParams.get("favorites") === "1";

  const recipes = await listRecipes({
    q,
    tagSlugs: tags,
    favoritesOnly,
    userId: session.user.id,
  });

  return NextResponse.json(recipes);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = recipeImportSchema.safeParse({
    ...body,
    ingredients: body.ingredients ?? [],
    steps: body.steps ?? [],
    tags: body.tags ?? [],
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Neplatná data", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const recipe = await createRecipeFromImport(parsed.data, session.user.id);
  return NextResponse.json({ id: recipe.id });
}
