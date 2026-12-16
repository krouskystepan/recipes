"use client";

import { useServerInsertedHTML } from "next/navigation";
import { themeInitScript } from "@/lib/theme";
import { recipeSortInitScript } from "@/lib/recipe-sort";
import { recipeViewInitScript } from "@/lib/recipe-view";

/** Injects FOUC prevention scripts into SSR HTML outside the client React tree. */
export function ThemeScript() {
  useServerInsertedHTML(() => (
    <>
      <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      <script dangerouslySetInnerHTML={{ __html: recipeViewInitScript }} />
      <script dangerouslySetInnerHTML={{ __html: recipeSortInitScript }} />
    </>
  ));
  return null;
}
