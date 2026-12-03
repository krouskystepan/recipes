"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function DeleteRecipeButton({ recipeId }: { recipeId: string }) {
  const router = useRouter();

  async function onDelete() {
    if (!confirm("Opravdu smazat tento recept?")) return;
    const res = await fetch(`/api/recipes/${recipeId}`, { method: "DELETE" });
    if (!res.ok) {
      toast.error("Smazání selhalo.");
      return;
    }
    toast.success("Recept smazán.");
    router.push("/");
    router.refresh();
  }

  return (
    <Button type="button" variant="destructive" size="sm" onClick={onDelete}>
      <Trash2 className="h-4 w-4" />
      Smazat
    </Button>
  );
}
