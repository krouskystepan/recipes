import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recipeInclude, recipeToExport } from "@/lib/recipes";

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

  const payload = recipes.map(recipeToExport);
  const date = new Date().toISOString().slice(0, 10);
  const body = JSON.stringify(payload, null, 2);

  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="recepty-backup-${date}.json"`,
    },
  });
}
