import { cookies } from "next/headers";
import { auth } from "@/lib/auth";
import {
  getRecentVisits,
  listCatalogTags,
  listRecipes,
  normalizeStoredTagNames,
} from "@/lib/recipes";
import { listFolders } from "@/lib/folders";
import { parseRecipeSort } from "@/lib/recipe-sort";
import { parseRecipeView } from "@/lib/recipe-view";
import { HomeClient } from "@/components/recipes/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  const cookieStore = await cookies();
  const initialView = parseRecipeView(
    cookieStore.get("recepty-recipe-view")?.value,
  );
  const initialSort = parseRecipeSort(
    cookieStore.get("recepty-recipe-sort")?.value,
  );

  await normalizeStoredTagNames();

  const userId = session?.user?.id;
  const [recipes, tags, recent, folders] = await Promise.all([
    listRecipes({ userId }),
    listCatalogTags(),
    userId ? getRecentVisits(userId, 3) : Promise.resolve([]),
    listFolders(),
  ]);

  return (
    <HomeClient
      initialRecipes={recipes.map((recipe) => ({
        id: recipe.id,
        title: recipe.title,
        photoPath: recipe.photoPath,
        updatedAt: recipe.updatedAt.toISOString(),
        isFavorite: recipe.isFavorite,
        tags: recipe.tags.map((recipeTag) => recipeTag.tag),
        ingredientNames: recipe.ingredients.map((ingredient) => ingredient.name),
        folderNames: recipe.folders.map((link) => link.folder.name),
      }))}
      tags={tags}
      folders={folders}
      recent={recent}
      initialView={initialView}
      initialSort={initialSort}
      isAdmin={session?.user?.role === "ADMIN"}
      isLoggedIn={Boolean(session?.user)}
    />
  );
}
