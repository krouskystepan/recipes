import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { listCatalogTags } from "@/lib/recipes";
import { TagsCatalog } from "@/components/admin/tags-catalog";

export default async function TagsPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "ADMIN") redirect("/");

  const tags = await listCatalogTags();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl text-foreground">Štítky</h1>
        <p className="mt-1 text-muted-foreground">
          Obecné štítky spravuje jen admin. Uživatelé je můžou přiřadit k
          receptům, ale nemůžou zakládat nové.
        </p>
      </div>
      <TagsCatalog initial={tags} />
    </div>
  );
}
