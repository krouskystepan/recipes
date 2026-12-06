import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listUsedTags } from "@/lib/recipes";
import { RecipeForm } from "@/components/recipes/recipe-form";

export default async function NewRecipePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const tags = await listUsedTags();

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-foreground">Nový recept</h1>
      <p className="text-muted-foreground">
        Vyplň formulář ručně, nebo nech ChatGPT převést recept do JSON.
      </p>
      <RecipeForm
        mode="create"
        existingTags={tags.map((t) => t.name)}
      />
    </div>
  );
}
