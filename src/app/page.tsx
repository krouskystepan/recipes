import { auth } from "@/lib/auth";
import {
  getRecentVisits,
  listRecipes,
  listUsedTags,
  normalizeStoredTagNames,
  pruneUnusedTags,
} from "@/lib/recipes";
import { HomeClient } from "@/components/recipes/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();

  await normalizeStoredTagNames();
  await pruneUnusedTags();

  const userId = session?.user?.id;
  const [recipes, tags, recent] = await Promise.all([
    listRecipes({ userId }),
    listUsedTags(),
    userId ? getRecentVisits(userId, 3) : Promise.resolve([]),
  ]);

  return (
    <HomeClient
      initialRecipes={recipes.map((r) => ({
        id: r.id,
        title: r.title,
        photoPath: r.photoPath,
        isFavorite: r.isFavorite,
        tags: r.tags.map((t) => t.tag),
        ingredientNames: r.ingredients.map((i) => i.name),
      }))}
      tags={tags}
      recent={recent}
      isAdmin={session?.user?.role === "ADMIN"}
      isLoggedIn={Boolean(session?.user)}
    />
  );
}
