"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  recipeId,
  initial,
}: {
  recipeId: string;
  initial: boolean;
}) {
  const router = useRouter();
  const [isFavorite, setIsFavorite] = useState(initial);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (!navigator.onLine) {
      toast.message("Oblíbené vyžaduje připojení.");
      return;
    }
    setPending(true);
    try {
      const res = await fetch(`/api/recipes/${recipeId}/favorite`, {
        method: isFavorite ? "DELETE" : "POST",
      });
      if (!res.ok) throw new Error();
      setIsFavorite(!isFavorite);
      router.refresh();
    } catch {
      toast.error("Nepodařilo se změnit oblíbené.");
    } finally {
      setPending(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={toggle}
      className={cn(
        isFavorite
          ? "border-favorite bg-favorite/10 text-favorite hover:border-favorite hover:bg-favorite hover:text-white"
          : "hover:border-favorite/50 hover:bg-favorite/10 hover:text-favorite",
      )}
    >
      <Heart
        className={cn(
          "h-4 w-4 transition-colors",
          isFavorite && "fill-current text-current",
        )}
      />
      {isFavorite ? "Oblíbené" : "Do oblíbených"}
    </Button>
  );
}
