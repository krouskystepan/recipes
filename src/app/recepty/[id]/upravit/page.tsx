import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listUsedTags, recipeInclude } from "@/lib/recipes";
import { RecipeForm } from "@/components/recipes/recipe-form";

type Props = { params: Promise<{ id: string }> };

export default async function EditRecipePage({ params }: Props) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const recipe = await prisma.recipe.findUnique({
    where: { id },
    include: recipeInclude,
  });
  if (!recipe) notFound();

  const allTags = await listUsedTags();

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl text-foreground">
        Upravit: {recipe.title}
      </h1>
      <RecipeForm
        mode="edit"
        recipeId={recipe.id}
        initialPhotoUrl={recipe.photoPath}
        existingTags={allTags.map((t) => t.name)}
        initial={{
          title: recipe.title,
          basePortions: String(recipe.basePortions),
          portionLabel: recipe.portionLabel,
          notes: recipe.notes,
          tags: recipe.tags.map((t) => t.tag.name),
          ingredients: recipe.ingredients.map((i) => ({
            amount: i.amount == null ? "" : String(i.amount),
            unit: i.unit || "",
            name: i.name,
          })),
          steps: recipe.steps.map((s) => s.text),
        }}
      />
    </div>
  );
}
