import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  MAX_UPLOAD_BYTES,
  deleteRecipePhoto,
  processAndSaveRecipePhoto,
} from "@/lib/photos";

type Params = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({ where: { id } });
  if (!recipe) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Chybí soubor" }, { status: 400 });
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json(
      { error: "Soubor je příliš velký (max 10 MB)." },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    await deleteRecipePhoto(recipe.photoPath);
    const relative = await processAndSaveRecipePhoto(id, buffer, file.type);
    await prisma.recipe.update({
      where: { id },
      data: { photoPath: relative, updatedById: session.user.id },
    });
    return NextResponse.json({ photoPath: relative });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Nahrání selhalo" },
      { status: 400 },
    );
  }
}
