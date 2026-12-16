import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildRecipesBackupZip } from "@/lib/backup";
import { recipeInclude } from "@/lib/recipes";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  if (session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Zakázáno" }, { status: 403 });
  }

  const recipes = await prisma.recipe.findMany({
    include: recipeInclude,
    orderBy: { title: "asc" },
  });

  const zip = await buildRecipesBackupZip(recipes);
  const date = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="recepty-backup-${date}.zip"`,
    },
  });
}
