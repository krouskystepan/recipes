import { notFound } from "next/navigation";
import { auth, canDeleteFolders } from "@/lib/auth";
import { listFolderRecipes } from "@/lib/folders";
import { listRecipeTitles } from "@/lib/recipes";
import { FolderDetailClient } from "@/components/folders/folder-detail-client";

type Props = { params: Promise<{ id: string }> };

export default async function FolderDetailPage({ params }: Props) {
  const session = await auth();
  const { id } = await params;
  const canManage = Boolean(session?.user);
  const [data, allRecipes] = await Promise.all([
    listFolderRecipes(id, session?.user?.id),
    canManage ? listRecipeTitles() : Promise.resolve([]),
  ]);
  if (!data) notFound();

  return (
    <FolderDetailClient
      folder={data.folder}
      recipes={data.recipes}
      allRecipes={allRecipes}
      canManage={canManage}
      canDelete={canDeleteFolders(session?.user?.role)}
    />
  );
}
