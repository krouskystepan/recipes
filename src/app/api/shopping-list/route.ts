import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  emptyPersisted,
  parsePersisted,
  type ShoppingListPersisted,
} from "@/lib/shopping-list";

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { shoppingList: true },
  });

  return NextResponse.json(parsePersisted(user?.shoppingList));
}

export async function PUT(req: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Neautorizováno" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Neplatná data" }, { status: 400 });
  }

  const persisted: ShoppingListPersisted = parsePersisted(body ?? emptyPersisted());

  await prisma.user.update({
    where: { id: session.user.id },
    data: { shoppingList: persisted },
  });

  return NextResponse.json(persisted);
}
