export const RECIPE_SORT_KEY = "recepty-recipe-sort";
export const RECIPE_SORT_COOKIE = "recepty-recipe-sort";
export const RECIPE_SORT_EVENT = "recepty-recipe-sort-change";

export type RecipeSort = "updated" | "title";

export function parseRecipeSort(value: string | null | undefined): RecipeSort {
  return value === "title" ? "title" : "updated";
}

export function readRecipeSort(): RecipeSort {
  try {
    return parseRecipeSort(localStorage.getItem(RECIPE_SORT_KEY));
  } catch {
    return "updated";
  }
}

function writeCookie(next: RecipeSort) {
  try {
    document.cookie = `${RECIPE_SORT_COOKIE}=${next};path=/;max-age=31536000;samesite=lax`;
  } catch {
    // ignore
  }
}

export function writeRecipeSort(next: RecipeSort) {
  try {
    localStorage.setItem(RECIPE_SORT_KEY, next);
  } catch {
    // ignore
  }
  writeCookie(next);
  window.dispatchEvent(new Event(RECIPE_SORT_EVENT));
}

export function syncRecipeSortCookie() {
  writeCookie(readRecipeSort());
}

export const recipeSortInitScript = `(function(){try{var k="${RECIPE_SORT_KEY}";var v=localStorage.getItem(k);if(v!=="title"&&v!=="updated")return;document.cookie="${RECIPE_SORT_COOKIE}="+v+";path=/;max-age=31536000;samesite=lax";}catch(e){}})();`;
