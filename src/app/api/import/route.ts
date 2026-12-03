import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { recipeImportArraySchema } from "@/lib/recipe-schema";
import { createRecipeFromImport } from "@/lib/recipes";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = recipeImportArraySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Neplatný JSON" }, { status: 400 });
  }

  const items = Array.isArray(parsed.data) ? parsed.data : [parsed.data];
  const created = [];
  for (const item of items) {
    const recipe = await createRecipeFromImport(item, session.user.id);
    created.push({ id: recipe.id, title: recipe.title });
  }

  return NextResponse.json({ created });
}
