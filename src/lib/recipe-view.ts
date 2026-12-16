export const RECIPE_VIEW_KEY = "recepty-recipe-view";
export const RECIPE_VIEW_COOKIE = "recepty-recipe-view";
export const RECIPE_VIEW_EVENT = "recepty-recipe-view-change";

export type RecipeView = "list" | "tiles";

export function parseRecipeView(value: string | null | undefined): RecipeView {
  return value === "tiles" ? "tiles" : "list";
}

export function readRecipeView(): RecipeView {
  try {
    return parseRecipeView(localStorage.getItem(RECIPE_VIEW_KEY));
  } catch {
    return "list";
  }
}

function writeCookie(next: RecipeView) {
  try {
    document.cookie = `${RECIPE_VIEW_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
  } catch {
    // ignore
  }
}

export function writeRecipeView(next: RecipeView) {
  try {
    localStorage.setItem(RECIPE_VIEW_KEY, next);
  } catch {
    // ignore
  }
  writeCookie(next);
  window.dispatchEvent(new Event(RECIPE_VIEW_EVENT));
}

/** Persist current localStorage preference to cookie without notifying subscribers. */
export function syncRecipeViewCookie() {
  writeCookie(readRecipeView());
}

/** Runs before paint: sync localStorage → cookie so the next SSR hits the right view. */
export const recipeViewInitScript = `(function(){try{var k="${RECIPE_VIEW_KEY}";var v=localStorage.getItem(k);if(v!=="list"&&v!=="tiles")return;document.cookie="${RECIPE_VIEW_COOKIE}="+v+";path=/;max-age=31536000;samesite=lax";}catch(e){}})();`;
