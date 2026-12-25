"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { FolderPlus, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FolderEditor } from "@/components/folders/folder-editor";
import { FolderRow } from "@/components/folders/folder-row";
import type { FolderSummary } from "@/lib/folder-types";
import { cn } from "@/lib/utils";

export function FoldersBrowser({
  initial,
  canManage = false,
  canDelete = false,
}: {
  initial: FolderSummary[];
  canManage?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const [folders, setFolders] = useState(initial);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<FolderSummary | null>(null);

  const visible = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("cs");
    if (!needle) return folders;
    return folders.filter((folder) =>
      folder.name.toLocaleLowerCase("cs").includes(needle),
    );
  }, [folders, query]);

  async function createFolder(data: { name: string; icon: string }) {
    const res = await fetch("/api/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Vytvoření selhalo");
    setFolders((prev) =>
      [...prev, json.folder].sort((a, b) =>
        a.name.localeCompare(b.name, "cs", { sensitivity: "base" }),
      ),
    );
    setCreating(false);
    toast.success("Složka vytvořena.");
    router.refresh();
  }

  async function saveFolder(data: { name: string; icon: string }) {
    if (!editing) return;
    const res = await fetch(`/api/folders/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || "Uložení selhalo");
    setFolders((prev) =>
      prev
        .map((folder) => (folder.id === editing.id ? json.folder : folder))
        .sort((a, b) =>
          a.name.localeCompare(b.name, "cs", { sensitivity: "base" }),
        ),
    );
    setEditing(null);
    toast.success("Složka uložena.");
    router.refresh();
  }

  async function removeFolder(folder: FolderSummary) {
    if (
      !window.confirm(
        `Smazat složku „${folder.name}“? Recepty zůstanou v knize.`,
      )
    ) {
      return;
    }
    const res = await fetch(`/api/folders/${folder.id}`, { method: "DELETE" });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(json.error || "Smazání selhalo");
      return;
    }
    setFolders((prev) => prev.filter((item) => item.id !== folder.id));
    toast.success("Složka smazána.");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat složku…"
          />
        </div>
        {canManage ? (
          <Button type="button" onClick={() => setCreating(true)}>
            <FolderPlus className="size-4" />
            Nová složka
          </Button>
        ) : null}
      </div>

      {canManage && creating ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-display text-lg">Nová složka</h2>
          <FolderEditor
            submitLabel="Vytvořit složku"
            onSubmit={createFolder}
            onCancel={() => setCreating(false)}
          />
        </div>
      ) : null}

      {canManage && editing ? (
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 font-display text-lg">Upravit složku</h2>
          <FolderEditor
            initialName={editing.name}
            initialIcon={editing.icon}
            submitLabel="Uložit složku"
            onSubmit={saveFolder}
            onCancel={() => setEditing(null)}
          />
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <p className="text-muted-foreground">
            {folders.length === 0
              ? canManage
                ? "Zatím tu není žádná složka. Vytvoř první a přidej do ní recepty."
                : "Zatím tu nejsou žádné složky."
              : "Žádná složka neodpovídá hledání."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          {visible.map((folder, index) => (
            <FolderRow
              key={folder.id}
              folder={folder}
              className={cn(index > 0 && "border-t border-border")}
              actions={
                canManage || canDelete ? (
                  <>
                    {canManage ? (
                      <button
                        type="button"
                        aria-label={`Upravit ${folder.name}`}
                        onClick={() => setEditing(folder)}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-3.5" />
                      </button>
                    ) : null}
                    {canDelete ? (
                      <button
                        type="button"
                        aria-label={`Smazat ${folder.name}`}
                        onClick={() => void removeFolder(folder)}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    ) : null}
                  </>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
