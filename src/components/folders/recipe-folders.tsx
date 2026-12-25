"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FolderGlyph } from "@/components/folders/folder-icon";
import { cn } from "@/lib/utils";

type FolderChoice = {
  id: string;
  name: string;
  icon: string;
  contains: boolean;
};

export function RecipeFolders({ recipeId }: { recipeId: string }) {
  const [open, setOpen] = useState(false);
  const [folders, setFolders] = useState<FolderChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/recipes/${recipeId}/folders`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Složky se nepodařilo načíst");
        if (!cancelled) setFolders(data.folders ?? []);
      })
      .catch((err) => {
        if (!cancelled) {
          toast.error(err instanceof Error ? err.message : "Chyba");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [recipeId]);

  async function toggle(folderId: string) {
    const previous = folders;
    const next = folders.map((folder) =>
      folder.id === folderId
        ? { ...folder, contains: !folder.contains }
        : folder,
    );
    setFolders(next);
    setSaving(true);
    try {
      const res = await fetch(`/api/recipes/${recipeId}/folders`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folderIds: next
            .filter((folder) => folder.contains)
            .map((folder) => folder.id),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Uložení selhalo");
      setFolders(data.folders ?? next);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Chyba");
      setFolders(previous);
    } finally {
      setSaving(false);
    }
  }

  const selected = folders.filter((folder) => folder.contains);

  return (
    <div className="no-print space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => setOpen((value) => !value)}
      >
        <FolderPlus className="size-4" />
        Složky
        {selected.length > 0 ? ` · ${selected.length}` : ""}
      </Button>

      {open ? (
        <div className="rounded-xl border border-border bg-card p-3 shadow-sm">
          {loading ? (
            <p className="text-sm text-muted-foreground">Načítám složky…</p>
          ) : folders.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nejdřív vytvoř složku v{" "}
              <Link href="/slozky" className="underline underline-offset-2">
                Složkách
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-1">
              {folders.map((folder) => (
                <li key={folder.id}>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void toggle(folder.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition hover:bg-muted/70",
                      folder.contains && "bg-primary/10",
                    )}
                  >
                    <FolderGlyph icon={folder.icon} className="size-4 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{folder.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {folder.contains ? "ve složce" : "přidat"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
