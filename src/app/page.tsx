import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getRecentVisits, listRecipes, listUsedTags, pruneUnusedTags } from "@/lib/recipes";
import { HomeClient } from "@/components/recipes/home-client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  await pruneUnusedTags();

  const [recipes, tags, recent] = await Promise.all([
    listRecipes({ userId: session.user.id }),
    listUsedTags(),
    getRecentVisits(session.user.id, 3),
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
      isAdmin={session.user.role === "ADMIN"}
    />
  );
}
