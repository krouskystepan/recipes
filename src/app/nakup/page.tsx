import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listRecipes } from "@/lib/recipes";
import { parsePersisted, persistedToState } from "@/lib/shopping-list";
import { ShoppingListClient } from "@/components/shopping/shopping-list-client";

export default async function ShoppingPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [recipes, user] = await Promise.all([
    listRecipes({ userId: session.user.id }),
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: { shoppingList: true },
    }),
  ]);

  const catalog = recipes.map((r) => ({
    id: r.id,
    title: r.title,
    basePortions: r.basePortions,
    portionLabel: r.portionLabel,
    ingredients: r.ingredients.map((i) => ({
      amount: i.amount,
      unit: i.unit,
      name: i.name,
      scalable: i.scalable,
    })),
  }));

  const initial = persistedToState(
    parsePersisted(user?.shoppingList),
    catalog,
  );

  return <ShoppingListClient recipes={catalog} initial={initial} />;
}
