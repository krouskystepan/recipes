export const THEME_STORAGE_KEY = "recepty-theme";

/** Blocking inline script for SSR HTML — runs before first paint. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);r.classList.toggle("light",!d);r.style.colorScheme=d?"dark":"light";r.style.backgroundColor=d?"#121110":"#f6f4f1";}catch(e){}})();`;
