import { auth, canDeleteFolders } from "@/lib/auth";
import { listFolders } from "@/lib/folders";
import { FoldersBrowser } from "@/components/folders/folders-browser";

export default async function FoldersPage() {
  const session = await auth();
  const folders = await listFolders();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-3xl text-foreground">Složky</h1>
        <p className="mt-1 text-muted-foreground">
          Společné složky s ikonou. Přidej do nich recepty a hledej mezi
          složkami i uvnitř nich.
        </p>
      </div>
      <FoldersBrowser
        initial={folders}
        canManage={Boolean(session?.user)}
        canDelete={canDeleteFolders(session?.user?.role)}
      />
    </div>
  );
}
