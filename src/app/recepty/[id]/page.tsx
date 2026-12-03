import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recipeInclude, recordVisit } from "@/lib/recipes";
import { RecipeDetail } from "@/components/recipes/recipe-detail";
import type { RecipeDetailData } from "@/lib/recipe-types";

type Props = { params: Promise<{ id: string }> };

export default async function RecipeDetailPage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ...recipeInclude,
      favorites: {
        where: { userId: session.user.id },
        select: { userId: true },
      },
    },
  });

  if (!recipe) {
    // Let the client try IndexedDB before giving up (e.g. offline shell).
    return <RecipeDetail id={id} initialRecipe={null} />;
  }

  await recordVisit(session.user.id, id);

  const tags = recipe.tags.map((t) => t.tag);
  const data: RecipeDetailData = {
    id: recipe.id,
    title: recipe.title,
    photoPath: recipe.photoPath,
    basePortions: recipe.basePortions,
    portionLabel: recipe.portionLabel,
    notes: recipe.notes,
    ingredients: recipe.ingredients,
    steps: recipe.steps,
    tags,
    createdBy: recipe.createdBy,
    updatedBy: recipe.updatedBy,
    createdAt: recipe.createdAt.toISOString(),
    updatedAt: recipe.updatedAt.toISOString(),
  };

  return (
    <RecipeDetail
      id={recipe.id}
      initialRecipe={data}
      initialFavorite={recipe.favorites.length > 0}
      isAdmin={session.user.role === "ADMIN"}
    />
  );
}
