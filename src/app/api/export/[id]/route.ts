import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildRecipesBackupZip } from "@/lib/backup";
import { recipeInclude } from "@/lib/recipes";

type Params = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: recipeInclude,
  });

  if (!recipe) {
    return NextResponse.json({ error: "Nenalezeno" }, { status: 404 });
  }

  const zip = await buildRecipesBackupZip([recipe]);
  const slug = recipe.title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return new NextResponse(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="recept-${slug || id}.zip"`,
    },
  });
}
