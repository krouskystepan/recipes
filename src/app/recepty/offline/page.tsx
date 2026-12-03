"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { RecipeDetail } from "@/components/recipes/recipe-detail";
import { Button } from "@/components/ui/button";

/**
 * Reads `id` from the real browser URL after mount.
 * Needed because the service worker may serve a cached shell for `/recepty/offline`
 * (ignoreSearch) whose RSC payload has no query — useSearchParams would stay empty.
 */
export default function OfflineRecipePage() {
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("id")?.trim();
    setId(fromUrl || "");
  }, []);

  if (id === null) {
    return <p className="text-muted-foreground">Načítám…</p>;
  }

  if (!id) {
    return (
      <div className="space-y-3">
        <p className="text-muted-foreground">
          Chybí identifikátor receptu. Otevři recept ze seznamu.
        </p>
        <Button asChild variant="outline">
          <Link href="/">Zpět na seznam</Link>
        </Button>
      </div>
    );
  }

  return <RecipeDetail id={id} initialRecipe={null} offlineMode />;
}
