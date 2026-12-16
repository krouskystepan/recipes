import { auth, canDeleteRecipes } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recipeInclude, recordVisit } from "@/lib/recipes";
import { RecipeDetail } from "@/components/recipes/recipe-detail";
import type { RecipeDetailData } from "@/lib/recipe-types";

type Props = { params: Promise<{ id: string }> };

export default async function RecipeDetailPage({ params }: Props) {
  const session = await auth();
  const { id } = await params;

  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: {
      ...recipeInclude,
      favorites: session?.user
        ? {
            where: { userId: session.user.id },
            select: { userId: true },
          }
        : false,
    },
  });

  if (!recipe) {
    // Let the client try IndexedDB before giving up (e.g. offline shell).
    return <RecipeDetail id={id} initialRecipe={null} />;
  }

  if (session?.user) {
    await recordVisit(session.user.id, id);
  }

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

  const isFavorite =
    session?.user && Array.isArray(recipe.favorites)
      ? recipe.favorites.length > 0
      : false;

  return (
    <RecipeDetail
      id={recipe.id}
      initialRecipe={data}
      initialFavorite={isFavorite}
      isAdmin={session?.user?.role === "ADMIN"}
      canDelete={canDeleteRecipes(session?.user?.role)}
      isLoggedIn={Boolean(session?.user)}
    />
  );
}
