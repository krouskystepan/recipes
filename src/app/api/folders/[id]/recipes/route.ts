import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  addRecipeToFolder,
  removeRecipeFromFolder,
  setFolderRecipes,
} from "@/lib/folders";

type Params = { params: Promise<{ id: string }> };

export async function PUT(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const recipeIds = Array.isArray(body.recipeIds)
    ? body.recipeIds.filter((value: unknown): value is string => typeof value === "string")
    : null;
  if (!recipeIds) {
    return NextResponse.json({ error: "Neplatná data." }, { status: 400 });
  }

  try {
    await setFolderRecipes(id, recipeIds);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Uložení selhalo";
    const status = message.includes("nenalezena") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const recipeId = typeof body.recipeId === "string" ? body.recipeId : "";
  if (!recipeId) {
    return NextResponse.json({ error: "Chybí recept." }, { status: 400 });
  }

  try {
    await addRecipeToFolder(id, recipeId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Přidání selhalo";
    const status = message.includes("nenalezen") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Nepřihlášen" }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(req.url);
  const recipeId = searchParams.get("recipeId") || "";
  if (!recipeId) {
    return NextResponse.json({ error: "Chybí recept." }, { status: 400 });
  }

  try {
    await removeRecipeFromFolder(id, recipeId);
    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Odebrání selhalo";
    const status = message.includes("nenalezena") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
