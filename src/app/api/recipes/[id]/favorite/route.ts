import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  const { id } = await params;

  await prisma.favorite.upsert({
    where: {
      userId_recipeId: { userId: session.user.id, recipeId: id },
    },
    create: { userId: session.user.id, recipeId: id },
    update: {},
  });

  return NextResponse.json({ isFavorite: true });
}

export async function DELETE(_req: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }
  const { id } = await params;

  await prisma.favorite.deleteMany({
    where: { userId: session.user.id, recipeId: id },
  });

  return NextResponse.json({ isFavorite: false });
}
