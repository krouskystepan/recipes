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
      initialRecipes={recipes.map((r) => ({
        id: r.id,
        title: r.title,
        photoPath: r.photoPath,
        updatedAt: r.updatedAt.toISOString(),
        isFavorite: r.isFavorite,
        tags: r.tags.map((t) => t.tag),
        ingredientNames: r.ingredients.map((i) => i.name),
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
