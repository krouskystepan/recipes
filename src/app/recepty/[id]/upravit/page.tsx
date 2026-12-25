import { notFound, redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { listCatalogTags, recipeInclude } from "@/lib/recipes";
import { listFoldersForRecipe } from "@/lib/folders";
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

  const [allTags, folders] = await Promise.all([
    listCatalogTags(),
    listFoldersForRecipe(recipe.id),
  ]);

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
        folders={folders.map((folder) => ({
          id: folder.id,
          name: folder.name,
          icon: folder.icon,
        }))}
        initial={{
          title: recipe.title,
          basePortions: String(recipe.basePortions),
          portionLabel: recipe.portionLabel,
          notes: recipe.notes,
          tags: recipe.tags.map((t) => t.tag.name),
          folderIds: folders.filter((folder) => folder.contains).map((folder) => folder.id),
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
