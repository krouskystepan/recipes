import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { recipeImportSchema } from "@/lib/recipe-schema";
import { createRecipeFromImport, listRecipes } from "@/lib/recipes";
import { setRecipeFolders } from "@/lib/folders";

export async function GET(req: Request) {
  const session = await auth();
  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q") || undefined;
  const tags = searchParams.getAll("tag").filter(Boolean);
  const favoritesOnly =
    Boolean(session?.user) && searchParams.get("favorites") === "1";

  const recipes = await listRecipes({
    q,
    tagSlugs: tags,
    favoritesOnly,
    userId: session?.user?.id,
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

  const folderIds = Array.isArray(body.folderIds)
    ? body.folderIds.filter((id: unknown): id is string => typeof id === "string")
    : [];
  if (folderIds.length > 0) {
    try {
      await setRecipeFolders(recipe.id, folderIds);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Složky se nepodařilo uložit";
      return NextResponse.json({ id: recipe.id, warning: message });
    }
  }

  return NextResponse.json({ id: recipe.id });
}
