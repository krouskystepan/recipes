"use client";

import { useServerInsertedHTML } from "next/navigation";
import { themeInitScript } from "@/lib/theme";

/** Injects the theme FOUC script into SSR HTML outside the client React tree. */
export function ThemeScript() {
  useServerInsertedHTML(() => (
    <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
  ));
  return null;
}
