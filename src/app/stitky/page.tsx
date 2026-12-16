import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listRecipeTitles, listTagsWithRecipes } from "@/lib/recipes";
import { TagsManager } from "@/components/recipes/tags-manager";

export default async function TagsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const [tags, allRecipes] = await Promise.all([
    listTagsWithRecipes(),
    listRecipeTitles(),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl text-foreground">Štítky</h1>
        <p className="mt-1 text-muted-foreground">
          Přejmenuj, slouč, nebo spravuj recepty u každého štítku.
        </p>
      </div>
      <TagsManager initial={tags} allRecipes={allRecipes} />
    </div>
  );
}
