import type { ReactNode } from "react";
import Link from "next/link";
import { FolderGlyph } from "@/components/folders/folder-icon";
import type { FolderSummary } from "@/lib/folder-types";
import { cn, formatRecipeCount } from "@/lib/utils";

export function FolderRow({
  folder,
  actions,
  className,
}: {
  folder: FolderSummary;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2 px-3 py-2.5", className)}>
      <Link
        href={`/slozky/${folder.id}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md transition hover:opacity-90"
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <FolderGlyph icon={folder.icon} className="size-5" />
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium text-foreground">
            {folder.name}
          </span>
          <span className="block text-sm text-muted-foreground">
            {formatRecipeCount(folder.count)}
          </span>
        </span>
      </Link>
      {actions ? <div className="flex shrink-0 items-center gap-0.5">{actions}</div> : null}
    </div>
  );
}
